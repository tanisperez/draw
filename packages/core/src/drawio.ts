import { uniqueId } from './ops.ts'
import type { Diagram, DiagramEdge, DiagramNode, EdgeEnd, EdgeKind } from './schema.ts'

/**
 * Importer for draw.io files (.drawio, .xml), without a DOM so it also runs in
 * a CLI. Reads the first page, maps shapes to Draw components, keeps the
 * nesting and the positions, and reports what could not be carried over.
 */

export interface ImportReport {
  fileName: string
  pages: number
  /** Shapes and connections read from the page. */
  elements: number
  converted: number
  containers: number
  /** Shapes with no equivalent, imported as a generic service box. */
  unmapped: number
  images: number
  edges: number
  skippedEdges: number
  /** How each kind of shape was translated, for the report table. */
  mappings: { from: string; to: string; count: number }[]
}

export interface ImportResult {
  diagram: Diagram
  report: ImportReport
}

interface XmlElement {
  name: string
  attrs: Record<string, string>
  children: XmlElement[]
  text: string
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (match, code: string) => {
    if (code[0] === '#') return String.fromCodePoint(code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10))
    return ENTITIES[code] ?? match
  })
}

/** A small XML reader, enough for draw.io files: elements, attributes and text. */
export function parseXml(source: string): XmlElement {
  const root: XmlElement = { name: '#root', attrs: {}, children: [], text: '' }
  const stack = [root]
  const tag = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g
  for (let m = tag.exec(source); m; m = tag.exec(source)) {
    const top = stack[stack.length - 1]
    if (m[1] !== undefined) top.text += m[1]
    else if (m[6] !== undefined) top.text += decodeEntities(m[6])
    else if (m[3] !== undefined) {
      if (m[2] === '/') {
        if (stack.length > 1) stack.pop()
        continue
      }
      const attrs: Record<string, string> = {}
      for (const a of m[4].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decodeEntities(a[2] ?? a[3] ?? '')
      const el: XmlElement = { name: m[3], attrs, children: [], text: '' }
      top.children.push(el)
      if (m[5] !== '/') stack.push(el)
    }
  }
  return root
}

function* walk(el: XmlElement): Generator<XmlElement> {
  for (const child of el.children) {
    yield child
    yield* walk(child)
  }
}

/** Pages are stored inline or as base64 of raw-deflated, URI-encoded XML. */
async function pageModel(diagram: XmlElement): Promise<XmlElement | undefined> {
  const inline = diagram.children.find((c) => c.name === 'mxGraphModel')
  if (inline) return inline
  const data = diagram.text.trim()
  if (!data) return undefined
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const xml = decodeURIComponent(await new Response(stream).text())
  return parseXml(xml).children.find((c) => c.name === 'mxGraphModel')
}

function parseStyle(style: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of style.split(';')) {
    if (!part) continue
    const eq = part.indexOf('=')
    if (eq < 0) out[part] = '1'
    else out[part.slice(0, eq)] = part.slice(eq + 1)
  }
  return out
}

/** Visible text of a draw.io label, which may hold HTML. */
function labelText(value: string): string {
  return decodeEntities(value.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}

const K8S_ICONS: Record<string, string> = {
  pod: 'k8s.pod',
  deploy: 'k8s.deployment',
  sts: 'k8s.statefulset',
  job: 'k8s.job',
  cronjob: 'k8s.job',
  svc: 'k8s.service',
  ing: 'k8s.route',
  ns: 'k8s.namespace',
  cm: 'k8s.configmap',
  secret: 'k8s.configmap',
  pv: 'k8s.volume',
  pvc: 'k8s.volume',
  node: 'k8s.node',
  master: 'k8s.node',
}

const AWS_ICONS: [RegExp, string][] = [
  [/ec2|instance/, 'app.vm'],
  [/rds|aurora|dynamodb/, 'data.database'],
  [/s3|bucket/, 'data.bucket'],
  [/lambda/, 'app.function'],
  [/elastic_load_balancing|elb|application_load_balancer/, 'net.lb'],
  [/api_gateway/, 'net.gateway'],
  [/cloudfront/, 'net.cdn'],
  [/sqs/, 'msg.queue'],
  [/sns/, 'msg.topic'],
  [/kinesis|msk/, 'msg.stream'],
  [/elasticache/, 'data.cache'],
  [/cognito|iam/, 'sec.identity'],
  [/route_53/, 'net.dns'],
  [/vpc/, 'cloud.vpc'],
  [/region/, 'cloud.region'],
  [/cloudwatch/, 'ops.metrics'],
  [/user/, 'people.user'],
]

/** Draw type for a draw.io shape style, plus a readable name of the source shape. */
function mapShape(style: Record<string, string>, container: boolean): { type: string; from: string; mapped: boolean } {
  const shape = style.shape ?? ''
  const icon = (style.prIcon ?? style.resIcon ?? '').toLowerCase()
  if (shape.includes('mxgraph.kubernetes')) {
    const type = K8S_ICONS[icon] ?? 'k8s.pod'
    return { type, from: `mxgraph.kubernetes.${icon || 'icon'}`, mapped: true }
  }
  const aws = `${shape} ${icon}`.toLowerCase()
  if (aws.includes('mxgraph.aws')) {
    const hit = AWS_ICONS.find(([re]) => re.test(aws))
    return { type: hit?.[1] ?? 'cloud.cloud', from: icon || shape, mapped: hit !== undefined }
  }
  if (container) return { type: style.dashed === '1' ? 'k8s.namespace' : 'group', from: 'Contenedor', mapped: true }
  if (/cylinder|datastore/.test(shape)) return { type: 'data.database', from: 'Cilindro', mapped: true }
  if (shape === 'cloud' || 'cloud' in style) return { type: 'cloud.cloud', from: 'Nube', mapped: true }
  if (/actor/i.test(shape)) return { type: 'people.user', from: 'Actor', mapped: true }
  if (shape === 'hexagon') return { type: 'k8s.pod', from: 'Hexágono', mapped: true }
  if (shape === 'parallelogram') return { type: 'app.function', from: 'Paralelogramo', mapped: true }
  if (shape === 'document' || shape === 'note') return { type: 'data.files', from: 'Documento', mapped: true }
  if (shape === 'process' || shape === '' || 'rounded' in style || 'whiteSpace' in style) {
    if ('ellipse' in style) return { type: 'net.router', from: 'Elipse', mapped: true }
    if ('rhombus' in style) return { type: 'app.microservice', from: 'Rombo', mapped: false }
    return { type: 'app.microservice', from: style.rounded === '1' ? 'Rectángulo redondeado' : 'Rectángulo', mapped: true }
  }
  return { type: 'app.microservice', from: shape || 'Forma', mapped: false }
}

/** Meaning of a connection from its look: dashed lines are events, two arrowheads mean data, red is security. */
function edgeKind(style: Record<string, string>): { kind: EdgeKind; both: boolean; dashed: boolean } {
  const dashed = style.dashed === '1'
  const both = style.startArrow !== undefined && style.startArrow !== 'none'
  const color = (style.strokeColor ?? '').toLowerCase()
  const red = /^#(?:[c-f][0-9a-f]|b[89a-f])[0-5][0-9a-f][0-5][0-9a-f]$/.test(color)
  const kind: EdgeKind = red ? 'security' : dashed ? 'event' : both ? 'data' : 'sync'
  return { kind, both, dashed }
}

/** Head of a draw.io arrow end, when Draw has one like it. */
function drawioEnd(arrow: string | undefined, fill: string | undefined): EdgeEnd | undefined {
  const hollow = fill === '0'
  switch (arrow) {
    case undefined:
    case 'classic':
    case 'classicThin':
    case 'block':
    case 'blockThin':
      return hollow ? 'block' : undefined
    case 'open':
    case 'openThin':
      return 'open'
    case 'oval':
      return hollow ? 'circle' : 'dot'
    case 'diamond':
    case 'diamondThin':
      return hollow ? 'diamond-open' : 'diamond'
    case 'ERmandOne':
    case 'ERone':
      return 'one'
    case 'ERmany':
    case 'ERoneToMany':
    case 'ERzeroToMany':
      return 'many'
    case 'none':
      return 'none'
    default:
      return undefined
  }
}

export async function importDrawio(source: string, fileName = 'diagram.drawio'): Promise<ImportResult> {
  const doc = parseXml(source)
  const file = doc.children.find((c) => c.name === 'mxfile')
  const pages = file ? file.children.filter((c) => c.name === 'diagram') : []
  const model = pages.length > 0 ? await pageModel(pages[0]) : doc.children.find((c) => c.name === 'mxGraphModel')
  if (!model) throw new Error('No es un archivo de draw.io: falta el modelo del diagrama.')

  // Cells, unwrapping UserObject/object, which carry the label for their inner mxCell.
  interface Cell {
    id: string
    parent?: string
    value: string
    style: Record<string, string>
    vertex: boolean
    edge: boolean
    source?: string
    target?: string
    geometry: Record<string, string>
  }
  const cells: Cell[] = []
  for (const el of walk(model)) {
    let cell = el
    let wrapper: XmlElement | undefined
    if (el.name === 'UserObject' || el.name === 'object') {
      wrapper = el
      cell = el.children.find((c) => c.name === 'mxCell') ?? el
    } else if (el.name !== 'mxCell') continue
    if (el.name === 'mxCell' && cells.some((c) => c.id === (el.attrs.id ?? ''))) continue
    const geometry = cell.children.find((c) => c.name === 'mxGeometry')?.attrs ?? {}
    const id = wrapper?.attrs.id ?? cell.attrs.id
    if (!id) continue
    cells.push({
      id,
      parent: cell.attrs.parent,
      value: wrapper?.attrs.label ?? cell.attrs.value ?? '',
      style: parseStyle(cell.attrs.style ?? ''),
      vertex: cell.attrs.vertex === '1',
      edge: cell.attrs.edge === '1',
      source: cell.attrs.source,
      target: cell.attrs.target,
      geometry,
    })
  }

  const byId = new Map(cells.map((c) => [c.id, c]))
  const isLayer = (id: string | undefined) => {
    const c = id === undefined ? undefined : byId.get(id)
    return c === undefined || (!c.vertex && !c.edge)
  }
  const hasChildren = new Set(cells.filter((c) => c.vertex && !isLayer(c.parent)).map((c) => c.parent!))

  let diagram: Diagram = { draw: 1, title: fileName.replace(/\.(drawio|xml)$/i, '').replace(/[^\w-]+/g, '-'), nodes: [], edges: [] }
  const rename = new Map<string, string>()
  const counts = new Map<string, { to: string; count: number }>()
  let unmapped = 0
  let images = 0
  let containers = 0
  const edgeLabels = new Map<string, string>()

  for (const c of cells) {
    if (!c.vertex) continue
    // Labels attached to an edge are separate cells in draw.io.
    if ('edgeLabel' in c.style && c.parent && byId.get(c.parent)?.edge) {
      edgeLabels.set(c.parent, labelText(c.value))
      continue
    }
    if (c.style.shape === 'image' || 'image' in c.style) {
      images++
      continue
    }
    const container = hasChildren.has(c.id) || c.style.container === '1' || 'swimlane' in c.style || c.style.group !== undefined || 'group' in c.style
    const mapped = mapShape(c.style, container)
    if (!mapped.mapped) unmapped++
    if (container) containers++
    const key = mapped.from
    const entry = counts.get(key) ?? { to: mapped.type, count: 0 }
    entry.count++
    counts.set(key, entry)

    const label = labelText(c.value)
    const id = uniqueId(diagram, label || mapped.type.split('.')[1])
    rename.set(c.id, id)
    const g = c.geometry
    const node: DiagramNode = {
      id,
      type: mapped.type,
      ...(label ? { label } : {}),
      x: Math.round(Number(g.x ?? 0)),
      y: Math.round(Number(g.y ?? 0)),
      w: Math.max(40, Math.round(Number(g.width ?? 192))),
      h: Math.max(32, Math.round(Number(g.height ?? 64))),
    }
    diagram = { ...diagram, nodes: [...diagram.nodes, node] }
  }
  // Nesting: draw.io children have coordinates relative to their parent, as Draw does.
  diagram = {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      const original = [...rename].find(([, id]) => id === node.id)![0]
      const parent = byId.get(original)?.parent
      const mapped = parent !== undefined ? rename.get(parent) : undefined
      return mapped ? { ...node, in: mapped } : node
    }),
  }
  // Move the drawing so its top-left corner sits at (40, 40).
  const top = diagram.nodes.filter((n) => n.in === undefined)
  if (top.length > 0) {
    const minX = Math.min(...top.map((n) => n.x ?? 0))
    const minY = Math.min(...top.map((n) => n.y ?? 0))
    diagram = { ...diagram, nodes: diagram.nodes.map((n) => (n.in === undefined ? { ...n, x: (n.x ?? 0) - minX + 40, y: (n.y ?? 0) - minY + 40 } : n)) }
  }

  let edges = 0
  let skippedEdges = 0
  for (const c of cells) {
    if (!c.edge) continue
    edges++
    const from = c.source ? rename.get(c.source) : undefined
    const to = c.target ? rename.get(c.target) : undefined
    if (!from || !to || from === to) {
      skippedEdges++
      continue
    }
    const { kind, both, dashed } = edgeKind(c.style)
    const width = Number(c.style.strokeWidth)
    const end = drawioEnd(c.style.endArrow, c.style.endFill)
    const start = both ? drawioEnd(c.style.startArrow, c.style.startFill) : undefined
    const label = labelText(c.value) || edgeLabels.get(c.id) || ''
    const edge: DiagramEdge = {
      from,
      to,
      kind,
      ...(both ? (start && start !== (end ?? 'filled') ? { start } : { both: true }) : {}),
      ...(end && end !== 'filled' ? { end } : {}),
      ...(dashed ? { dash: c.style.dashPattern?.startsWith('1 ') ? ('dotted' as const) : ('dashed' as const) } : {}),
      ...(width > 0 && width <= 12 && width !== 2 ? { width } : {}),
      ...(c.style.edgeStyle === 'none' || c.style.curved === '1' ? { route: c.style.curved === '1' ? ('curve' as const) : ('straight' as const) } : {}),
      ...(label ? { label } : {}),
    }
    diagram = { ...diagram, edges: [...diagram.edges, edge] }
  }

  const shapes = cells.filter((c) => c.vertex).length
  return {
    diagram,
    report: {
      fileName,
      pages: Math.max(pages.length, 1),
      elements: shapes + edges,
      converted: diagram.nodes.length,
      containers,
      unmapped,
      images,
      edges: diagram.edges.length,
      skippedEdges,
      mappings: [...counts].map(([from, v]) => ({ from, to: v.to, count: v.count })).sort((a, b) => b.count - a.count),
    },
  }
}

/** True when the text looks like a draw.io document. */
export function isDrawio(text: string): boolean {
  const head = text.trimStart().slice(0, 400)
  return /^<(\?xml[^>]*>\s*)?<(mxfile|mxGraphModel)\b/.test(head) || /<mxfile\b/.test(head)
}
