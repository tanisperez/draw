import { componentInfo, iconFor, isContainer, type SchemeKind } from './catalog.ts'
import { outline } from './shapes.ts'
import { withDescendants } from './ops.ts'
import { legendEntries, legendMarkup, legendSize } from './legend.ts'
import { SIDE_DIRECTION, absoluteBox, chooseSides, isHidden, nodeSize, sidePoint, visibleEdges, withinContainer, type Box, type Point, type Side } from './geometry.ts'
import { GLOW_FILTER, type Paint, type TonePaint } from './paint.ts'
import type { Diagram, DiagramEdge, DiagramNode, EdgeEnd, EdgeKind, Route } from './schema.ts'

/**
 * SVG rendering shared by the canvas and the exports. Everything here returns
 * plain strings, with no DOM, so the CLI and the MCP server produce exactly
 * what the editor shows.
 */

export const FONT_SANS = "Geist, system-ui, -apple-system, 'Segoe UI', sans-serif"
export const FONT_MONO = "'Geist Mono', ui-monospace, 'SF Mono', Menlo, monospace"

export function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const n = (value: number) => Number(value.toFixed(2)).toString()

/** Shortens a label so it fits `width` px, by an estimate (there is no DOM to measure). */
export function fitText(text: string, width: number, fontSize: number, mono = false): string {
  const max = Math.floor(width / (fontSize * (mono ? 0.6 : 0.56)))
  if (text.length <= max) return text
  return max <= 1 ? '…' : `${text.slice(0, max - 1).trimEnd()}…`
}

/**
 * Icon tile of a component type: the rounded square with the category tint and
 * the icon drawn with the category color, `size` px wide at (x, y).
 */
export function iconMarkup(type: string, paint: Paint, x: number, y: number, size = 36): string {
  const cat = paint.category[componentInfo(type).category]
  const art = iconFor(type).replaceAll('{c}', cat.stroke).replaceAll('{bg}', paint.raised)
  return (
    `<svg x="${n(x)}" y="${n(y)}" width="${size}" height="${size}" viewBox="0 0 32 32">` +
    `<rect x="0.5" y="0.5" width="31" height="31" rx="9" fill="${cat.tile}" stroke="${cat.stroke}" stroke-opacity="0.16"/>` +
    `<g transform="translate(4 4)" fill="none" stroke="${cat.stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${art}</g></svg>`
  )
}

/** Tone of a scheme shape; indigo, the accent, unless the node picks one. */
export function nodeTone(node: DiagramNode, paint: Paint): TonePaint {
  return paint.tone[node.color ?? 'indigo']
}

/** Whether a node glows: its own `glow` wins, else the diagram decides (on with `theme: neon`). */
export function nodeGlows(node: DiagramNode, paint: Paint): boolean {
  return node.glow ?? paint.glow === true
}

/** A blurred copy of `markup` behind a shape, when it glows. */
function glow(on: boolean, markup: string): string {
  return on ? `<g filter="url(#draw-glow)" opacity="0.7">${markup}</g>` : ''
}

const MONO = escapeXml(FONT_MONO)

function monoText(x: number, y: number, text: string, size: number, fill: string, extra = ''): string {
  return `<text x="${n(x)}" y="${n(y)}" font-family="${MONO}" font-size="${size}" fill="${fill}"${extra}>${escapeXml(text)}</text>`
}

/** Title tab on the top edge of a scheme card or panel: a solid tone pill. */
function tabMarkup(tone: TonePaint, x: number, maxW: number, tab: string, height: number, size: number, sub?: string): { markup: string; glow: string } {
  const label = fitText(tab, maxW - 18, size, true)
  const subText = sub ? fitText(sub, Math.max(0, maxW - estimateTextWidth(label, size) - 28), 11, true) : ''
  const width = Math.min(maxW, estimateTextWidth(label, size) + 18 + (subText ? estimateTextWidth(subText, 11) + 10 : 0))
  const baseline = height / 2 + size * 0.36
  const rect = `<rect x="${n(x)}" y="0" width="${n(width)}" height="${height}" rx="5" fill="${tone.base}"/>`
  return {
    markup:
      rect +
      monoText(x + 9, baseline, label, size, tone.onBase, ' font-weight="600"') +
      (subText ? monoText(x + 19 + estimateTextWidth(label, size), baseline, subText, 11, tone.onBase, ' fill-opacity="0.75"') : ''),
    glow: rect,
  }
}

/** Title and optional detail line of a scheme shape, centered vertically in [top, bottom]. */
function titleLines(paint: Paint, tone: TonePaint, node: DiagramNode, title: string, x: number, top: number, bottom: number, width: number, size: number, anchor = ''): string {
  const mid = (top + bottom) / 2
  const label = fitText(title, width, size, true)
  if (!node.sub) return monoText(x, mid + size * 0.36, label, size, tone.text, ` font-weight="600"${anchor}`)
  return (
    monoText(x, mid - 2, label, size, tone.text, ` font-weight="600"${anchor}`) +
    monoText(x, mid + 14, fitText(node.sub, width, 11, true), 11, paint.fgMuted, anchor)
  )
}

/** Inner markup of a scheme shape: card, block, command, value or tag, with no icon. */
export function schemeMarkup(node: DiagramNode, kind: SchemeKind, paint: Paint, size: { w: number; h: number }): string {
  const { w, h } = size
  const tone = nodeTone(node, paint)
  const on = nodeGlows(node, paint)
  const title = node.label ?? componentInfo(node.type).name
  const dash = node.border === 'dashed' ? ' stroke-dasharray="5 4"' : ''
  const frame = (y: number, rx: number, fill: string, stroke = tone.border, width = 1.5) =>
    `<rect x="0.75" y="${n(y + 0.75)}" width="${n(w - 1.5)}" height="${n(h - y - 1.5)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"${dash}/>`
  const halo = (y: number, rx: number) => `<rect x="0.75" y="${n(y + 0.75)}" width="${n(w - 1.5)}" height="${n(h - y - 1.5)}" rx="${rx}" fill="none" stroke="${tone.base}" stroke-width="3"/>`
  const center = ' text-anchor="middle"'
  switch (kind) {
    case 'card': {
      if (!node.tab) return glow(on, halo(0, 10)) + frame(0, 10, tone.fill) + titleLines(paint, tone, node, title, 16, 0, h, w - 32, 15)
      const tab = tabMarkup(tone, 12, w - 24, node.tab, 22, 12)
      return glow(on, halo(11, 10) + tab.glow) + frame(11, 10, tone.fill) + tab.markup + titleLines(paint, tone, node, title, 16, 24, h, w - 32, 15)
    }
    case 'block':
      return glow(on, halo(0, 8)) + frame(0, 8, tone.fill) + titleLines(paint, tone, node, title, w / 2, 0, h, w - 20, 14, center)
    case 'command': {
      const prompt = title.startsWith('$')
      const x = prompt ? 14 : 28
      const label = fitText(title, w - x - (prompt ? 26 : 14), 14, true)
      const mid = node.sub ? h / 2 - 2 : h / 2 + 5
      const cursorX = x + estimateTextWidth(label, 14) + 4
      return (
        glow(on, halo(0, 8)) +
        frame(0, 8, paint.raised) +
        (prompt ? '' : `<circle cx="16" cy="${n(mid - 5)}" r="3.5" fill="${paint.fgSubtle}"/>`) +
        monoText(x, mid, label, 14, tone.text, ' font-weight="600"') +
        (prompt ? `<rect x="${n(cursorX)}" y="${n(mid - 13)}" width="8" height="16" fill="${tone.base}"/>` : '') +
        (node.sub ? monoText(x, mid + 16, fitText(node.sub, w - x - 14, 11, true), 11, paint.fgMuted) : '')
      )
    }
    case 'value': {
      const big = Math.max(14, Math.min(28, h * 0.32, (w - 16) / Math.max(1, title.length) / 0.6))
      const mid = node.sub ? h / 2 - 4 : h / 2 + big * 0.36
      return (
        glow(on, halo(0, 8)) +
        frame(0, 8, tone.fill) +
        monoText(w / 2, mid + (node.sub ? big * 0.36 - 2 : 0), fitText(title, w - 12, big, true), Math.round(big), tone.text, ` font-weight="600"${center}`) +
        (node.sub ? monoText(w / 2, mid + big * 0.36 + 16, fitText(node.sub, w - 12, 11, true), 11, paint.fgMuted, center) : '')
      )
    }
    case 'tag':
      return (
        glow(on, halo(0, 5)) +
        frame(0, 5, tone.fill, tone.border, 1) +
        monoText(w / 2, h / 2 + 4.1, fitText(title, w - 12, 11.5, true), 11.5, tone.text, center)
      )
  }
}

/** Inner markup of a component node, in a box at (0, 0) of the given size. */
export function nodeMarkup(node: DiagramNode, paint: Paint, size = nodeSize(node)): string {
  const { w, h } = size
  const info = componentInfo(node.type)
  if (info.scheme) return schemeMarkup(node, info.scheme, paint, size)
  const cat = paint.category[info.category]
  const shape = outline(info.shape, w, h, { fill: paint.raised, stroke: cat.border, tint: cat.tile, mark: cat.stroke })
  // The halo is the same outline, unfilled and with a wider stroke, blurred.
  const halo = nodeGlows(node, paint)
    ? glow(true, outline(info.shape, w, h, { fill: 'none', stroke: cat.stroke, tint: 'none', mark: 'none' }).markup.replaceAll('stroke-width="1.25"', 'stroke-width="3"'))
    : ''
  const { left, right, top, bottom } = shape.inset
  const cy = top + (h - top - bottom) / 2
  const textX = left + 48
  const room = w - textX - right
  const label = fitText(node.label ?? info.name, room, 13)
  const labelY = node.sub ? cy - 3 : cy + 4.5
  return [
    halo,
    shape.markup,
    iconMarkup(node.type, paint, left, cy - 18),
    `<text x="${n(textX)}" y="${n(labelY)}" font-family="${escapeXml(FONT_SANS)}" font-size="13" font-weight="600" fill="${paint.fg}">${escapeXml(label)}</text>`,
    node.sub
      ? `<text x="${n(textX)}" y="${n(cy + 13)}" font-family="${escapeXml(FONT_MONO)}" font-size="11" fill="${paint.fgMuted}">${escapeXml(fitText(node.sub, room, 11, true))}</text>`
      : '',
  ].join('')
}

/**
 * Inner markup of a container, in the style of its type: namespace, cluster,
 * zone or group. A collapsed one shows as a card with a summary of its contents.
 */
export function containerMarkup(node: DiagramNode, paint: Paint, size = nodeSize(node), summary?: string): string {
  const { w, h } = size
  const info = componentInfo(node.type)
  if (node.collapsed) {
    const card = { ...node, sub: summary ?? node.sub, label: node.label ?? node.id }
    const markup = nodeMarkup(card, paint, size)
    // A second outline hints at the stacked contents.
    return `<rect x="4.5" y="4.5" width="${n(w - 1)}" height="${n(h - 1)}" rx="12" fill="${paint.surface}" stroke="${paint.borderStrong}"/>` + markup
  }
  if (info.container === 'panel') {
    const tone = nodeTone(node, paint)
    const on = nodeGlows(node, paint)
    const dash = node.border === 'dashed' ? ' stroke-dasharray="6 5"' : ''
    const box = `x="0.75" y="12.75" width="${n(w - 1.5)}" height="${n(h - 13.5)}" rx="12"`
    const tab = tabMarkup(tone, 14, w - 28, node.tab ?? node.label ?? node.id, 26, 13, node.tab ? node.label : node.sub)
    return (
      glow(on, `<rect ${box} fill="none" stroke="${tone.base}" stroke-width="3"/>` + tab.glow) +
      `<rect ${box} fill="${tone.fill}" fill-opacity="0.6" stroke="${tone.border}" stroke-width="1.5"${dash}/>` +
      tab.markup
    )
  }
  const label = fitText(node.label ?? node.id, w - 52, 11.5, true)
  const frame = {
    namespace: `rx="12" fill="${paint.bg}" stroke="${paint.borderHover}" stroke-dasharray="5 4"`,
    cluster: `rx="16" fill="${paint.surface}" stroke="${paint.borderStrong}"`,
    // Zones (VPC, availability zone) take the accent tint, whatever their category.
    zone: `rx="14" fill="${paint.accentSubtle}" stroke="${paint.category.k8s.border}"`,
    group: `rx="12" fill="none" stroke="${paint.borderStrong}" stroke-dasharray="5 4"`,
  }[info.container ?? 'namespace']
  const halo = glow(nodeGlows(node, paint), `<rect x="0.5" y="0.5" width="${n(w - 1)}" height="${n(h - 1)}" rx="12" fill="none" stroke="${paint.category[info.category].stroke}" stroke-width="3"/>`)
  return [
    halo,
    `<rect x="0.5" y="0.5" width="${n(w - 1)}" height="${n(h - 1)}" stroke-width="1" ${frame}/>`,
    iconMarkup(node.type, paint, 12, 10, 20),
    `<text x="39" y="24" font-family="${escapeXml(FONT_MONO)}" font-size="11.5" fill="${paint.fgMuted}">${escapeXml(label)}</text>`,
  ].join('')
}

export interface EdgeGeometry {
  path: string
  label: Point
}

/** Rounded polyline through the given points. */
function roundedPolyline(points: Point[], radius: number): string {
  if (points.length < 2) return ''
  let d = `M ${n(points[0].x)} ${n(points[0].y)}`
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]
    const cur = points[i]
    const next = points[i + 1]
    const inLen = Math.hypot(cur.x - prev.x, cur.y - prev.y)
    const outLen = Math.hypot(next.x - cur.x, next.y - cur.y)
    const r = Math.min(radius, inLen / 2, outLen / 2)
    if (r <= 0.01) {
      d += ` L ${n(cur.x)} ${n(cur.y)}`
      continue
    }
    const a = { x: cur.x - ((cur.x - prev.x) / inLen) * r, y: cur.y - ((cur.y - prev.y) / inLen) * r }
    const b = { x: cur.x + ((next.x - cur.x) / outLen) * r, y: cur.y + ((next.y - cur.y) / outLen) * r }
    d += ` L ${n(a.x)} ${n(a.y)} Q ${n(cur.x)} ${n(cur.y)} ${n(b.x)} ${n(b.y)}`
  }
  const last = points[points.length - 1]
  return `${d} L ${n(last.x)} ${n(last.y)}`
}

/** Point halfway along a polyline. */
function midpoint(points: Point[]): Point {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y))
  let remaining = lengths.reduce((a, b) => a + b, 0) / 2
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i]) {
      const t = lengths[i] === 0 ? 0 : remaining / lengths[i]
      return { x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t }
    }
    remaining -= lengths[i]
  }
  return points[points.length - 1]
}

const STUB = 20

const horizontal = (side: Side) => side === 'left' || side === 'right'

/** Corner points of an orthogonal route between two sides, before rounding. */
function orthogonalPoints(source: Point, target: Point, sourceSide: Side, targetSide: Side): Point[] {
  const ds = SIDE_DIRECTION[sourceSide]
  const dt = SIDE_DIRECTION[targetSide]
  const a = { x: source.x + ds.x * STUB, y: source.y + ds.y * STUB }
  const b = { x: target.x + dt.x * STUB, y: target.y + dt.y * STUB }
  if (horizontal(sourceSide) && horizontal(targetSide)) {
    // Facing sides with room between them: one vertical segment halfway.
    if ((b.x - a.x) * ds.x >= 0 && ds.x === -dt.x) {
      const midX = (source.x + target.x) / 2
      return [source, { x: midX, y: source.y }, { x: midX, y: target.y }, target]
    }
    const midY = (source.y + target.y) / 2
    return [source, a, { x: a.x, y: midY }, { x: b.x, y: midY }, b, target]
  }
  if (!horizontal(sourceSide) && !horizontal(targetSide)) {
    if ((b.y - a.y) * ds.y >= 0 && ds.y === -dt.y) {
      const midY = (source.y + target.y) / 2
      return [source, { x: source.x, y: midY }, { x: target.x, y: midY }, target]
    }
    const midX = (source.x + target.x) / 2
    return [source, a, { x: midX, y: a.y }, { x: midX, y: b.y }, b, target]
  }
  // One horizontal side and one vertical: a single corner when it lies ahead of both.
  const corner = horizontal(sourceSide) ? { x: target.x, y: source.y } : { x: source.x, y: target.y }
  const aheadOfSource = (corner.x - source.x) * ds.x + (corner.y - source.y) * ds.y > 0
  const aheadOfTarget = (corner.x - target.x) * dt.x + (corner.y - target.y) * dt.y > 0
  if (aheadOfSource && aheadOfTarget) return [source, corner, target]
  return horizontal(sourceSide) ? [source, a, { x: a.x, y: b.y }, b, target] : [source, a, { x: b.x, y: a.y }, b, target]
}

/** Drops repeated points and the middle one of three in a line, so straight runs stay one segment. */
function simplify(points: Point[]): Point[] {
  const out: Point[] = []
  for (const p of points) {
    const last = out[out.length - 1]
    if (last && Math.abs(last.x - p.x) < 0.01 && Math.abs(last.y - p.y) < 0.01) continue
    const before = out[out.length - 2]
    if (before && last && Math.abs((last.x - before.x) * (p.y - last.y) - (last.y - before.y) * (p.x - last.x)) < 0.01) out.pop()
    out.push(p)
  }
  return out
}

/**
 * Path of an edge between two points on the given sides of their nodes
 * (right to left by default, the classic flow).
 */
export function edgeGeometry(route: Route, source: Point, target: Point, sourceSide: Side = 'right', targetSide: Side = 'left'): EdgeGeometry {
  if (route === 'straight') {
    return { path: `M ${n(source.x)} ${n(source.y)} L ${n(target.x)} ${n(target.y)}`, label: midpoint([source, target]) }
  }
  if (route === 'curve') {
    const ds = SIDE_DIRECTION[sourceSide]
    const dt = SIDE_DIRECTION[targetSide]
    const reach = horizontal(sourceSide) ? Math.abs(target.x - source.x) : Math.abs(target.y - source.y)
    const c = Math.max(reach / 2, 40)
    const c1 = { x: source.x + ds.x * c, y: source.y + ds.y * c }
    const c2 = { x: target.x + dt.x * c, y: target.y + dt.y * c }
    const path = `M ${n(source.x)} ${n(source.y)} C ${n(c1.x)} ${n(c1.y)} ${n(c2.x)} ${n(c2.y)} ${n(target.x)} ${n(target.y)}`
    // Point of the cubic at t = 0.5.
    const label = { x: (source.x + 3 * c1.x + 3 * c2.x + target.x) / 8, y: (source.y + 3 * c1.y + 3 * c2.y + target.y) / 8 }
    return { path, label }
  }
  const points = simplify(orthogonalPoints(source, target, sourceSide, targetSide))
  return { path: roundedPolyline(points, 10), label: midpoint(points) }
}

export const STROKE_WIDTH: Record<NonNullable<DiagramEdge['style']>, number> = {
  solid: 2,
  dashed: 2,
  dotted: 2,
  thick: 3.5,
  thin: 1.25,
}
export const STROKE_DASH: Partial<Record<NonNullable<DiagramEdge['style']>, string>> = {
  dashed: '7 5',
  dotted: '0.1 5',
}

/** The markers an edge shows at each end, resolving the defaults and `both`. */
export function edgeMarkers(edge: DiagramEdge): { start: EdgeEnd; end: EdgeEnd } {
  const end = edge.end ?? 'filled'
  return { start: edge.start ?? (edge.both ? end : 'none'), end }
}

export const MARKER_ENDS: EdgeEnd[] = ['filled', 'open', 'dot', 'diamond']

/** SVG `<marker>` for an end shape, in the given color. Ids look like `draw-filled-sync`. */
export function markerMarkup(shape: EdgeEnd, kind: EdgeKind, color: string): string {
  const art = {
    filled: `<path d="M1 1 L9 5 L1 9 Z" fill="${color}"/>`,
    open: `<path d="M1.5 1.5 L8.5 5 L1.5 8.5" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    dot: `<circle cx="5" cy="5" r="3" fill="${color}"/>`,
    diamond: `<path d="M1 5 L5 1.6 L9 5 L5 8.4 Z" fill="${color}"/>`,
    none: '',
  }[shape]
  const refX = shape === 'dot' || shape === 'diamond' ? 5 : 8
  return `<marker id="draw-${shape}-${kind}" viewBox="0 0 10 10" refX="${refX}" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse">${art}</marker>`
}

/** Rough text width, enough to size an edge label background without a DOM. */
export function estimateTextWidth(text: string, fontSize: number, mono = true): number {
  return text.length * fontSize * (mono ? 0.6 : 0.55)
}

/**
 * Text under a collapsed container: how many elements it holds and how many
 * connections cross its border, as in the "Estados de un contenedor" board.
 */
export function collapsedSummary(diagram: Diagram, id: string): string {
  const inside = diagram.nodes.filter((node) => node.id !== id && withinContainer(diagram, node.id, id))
  const ids = new Set(inside.map((node) => node.id))
  const links = diagram.edges.filter((e) => ids.has(e.from) !== ids.has(e.to) || (ids.has(e.from) && ids.has(e.to))).length
  return `${inside.length} · ${links} enlaces`
}

/** Handle points of an edge in diagram coordinates, between the nodes that show its ends. */
export function edgeEnds(
  diagram: Diagram,
  edge: { from: string; to: string },
): { source: Point; target: Point; sourceSide: Side; targetSide: Side } | undefined {
  const from = absoluteBox(diagram, edge.from)
  const to = absoluteBox(diagram, edge.to)
  if (!from || !to) return undefined
  const [sourceSide, targetSide] = chooseSides(from, to)
  return { source: sidePoint(from, sourceSide), target: sidePoint(to, targetSide), sourceSide, targetSide }
}

/** Bounding box of every node, in diagram coordinates. */
export function diagramBounds(diagram: Diagram): Box {
  if (diagram.nodes.length === 0) return { x: 0, y: 0, w: 0, h: 0 }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const node of diagram.nodes) {
    if (isHidden(diagram, node.id)) continue
    const box = absoluteBox(diagram, node.id)!
    minX = Math.min(minX, box.x)
    minY = Math.min(minY, box.y)
    maxX = Math.max(maxX, box.x + box.w)
    maxY = Math.max(maxY, box.y + box.h)
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

export interface RenderOptions {
  paint: Paint
  /** Space around the diagram, in px. */
  padding?: number
  /** Fill the background with the theme color. */
  background?: boolean
  /** Keep the edge animations (CSS, honouring reduced motion). */
  animations?: boolean
  /** YAML source to embed, so dropping the SVG back into Draw restores the diagram. */
  embedSource?: string
  /** Only render these nodes (and the edges between them). */
  only?: Set<string>
  /** Draw the legend of connection meanings at this corner, outside the diagram. */
  legend?: 'bottom-left' | 'top-right'
}

const ANIMATION_CSS =
  '@keyframes draw-packets{to{stroke-dashoffset:-22.1}}@keyframes draw-flow{to{stroke-dashoffset:-12}}@keyframes draw-pulse{50%{stroke-opacity:0}}' +
  '.draw-anim-packets{animation:draw-packets 1.2s linear infinite}.draw-anim-flow{animation:draw-flow .8s linear infinite}.draw-anim-pulse{animation:draw-pulse 1.6s ease-in-out infinite}' +
  '@media (prefers-reduced-motion:reduce){[class^=draw-anim]{animation:none}}'

/** Renders the whole diagram as a standalone SVG document. */
export function renderSvg(diagram: Diagram, options: RenderOptions): string {
  const { padding = 32, background = true, animations = true, embedSource, legend } = options
  // `theme: neon` keeps the given colors and lights everything up.
  const paint = diagram.theme === 'neon' && !options.paint.glow ? { ...options.paint, glow: true } : options.paint
  // A selected container brings its contents along.
  const only = options.only ? withDescendants(diagram, options.only) : undefined
  const view: Diagram = only
    ? { ...diagram, nodes: diagram.nodes, edges: diagram.edges.filter((e) => only.has(e.from) && only.has(e.to)) }
    : diagram
  const visible = view.nodes.filter((node) => (!only || only.has(node.id)) && !isHidden(view, node.id))
  const bounds = diagramBounds({ ...view, nodes: visible.length > 0 ? visible : view.nodes })
  const entries = legend ? legendEntries(view) : []
  const legendBox = entries.length > 0 ? legendSize(entries) : undefined
  const legendGap = legendBox ? legendBox.h + 24 : 0
  const width = Math.ceil(Math.max(bounds.w, legendBox?.w ?? 0) + padding * 2)
  const height = Math.ceil(bounds.h + legendGap + padding * 2)
  const ox = padding - bounds.x
  // A top-right legend sits above the diagram, a bottom-left one below it.
  const oy = padding - bounds.y + (legend === 'top-right' ? legendGap : 0)

  // Only the markers the diagram uses.
  const used = new Set<string>()
  for (const edge of view.edges) {
    const kind = edge.kind ?? 'neutral'
    const { start, end } = edgeMarkers(edge)
    for (const shape of [start, end]) if (shape !== 'none') used.add(`${shape}|${kind}`)
  }
  const markers = [...used]
    .map((key) => {
      const [shape, kind] = key.split('|') as [EdgeEnd, EdgeKind]
      return markerMarkup(shape, kind, paint.edge[kind])
    })
    .join('')

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(diagram.title ?? 'Diagrama de Draw')}">`,
  )
  if (diagram.title) parts.push(`<title>${escapeXml(diagram.title)}</title>`)
  if (embedSource !== undefined) {
    // "]]>" cannot appear inside CDATA, so it is split across two sections.
    const cdata = embedSource.replace(/]]>/g, ']]]]><![CDATA[>')
    parts.push(`<metadata id="draw-source" data-format="draw-yaml"><![CDATA[${cdata}]]></metadata>`)
  }
  parts.push(`<defs>${markers}${paint.glow || view.nodes.some((node) => node.glow) ? GLOW_FILTER : ''}</defs>`)
  if (animations && view.edges.some((e) => e.anim && e.anim !== 'none')) parts.push(`<style>${ANIMATION_CSS}</style>`)
  if (background) parts.push(`<rect width="100%" height="100%" fill="${paint.bg}"/>`)
  parts.push(`<g transform="translate(${n(ox)} ${n(oy)})">`)

  // Containers first (outer before inner), then edges, then components on top.
  const depthOf = (node: DiagramNode) => {
    let d = 0
    let cur: DiagramNode | undefined = node
    const seen = new Set<string>()
    while (cur?.in !== undefined && !seen.has(cur.id)) {
      seen.add(cur.id)
      d++
      cur = view.nodes.find((x) => x.id === cur!.in)
    }
    return d
  }
  const containers = visible.filter((node) => isContainer(node.type)).sort((a, b) => depthOf(a) - depthOf(b))
  for (const node of containers) {
    const box = absoluteBox(view, node.id)!
    const summary = node.collapsed ? collapsedSummary(view, node.id) : undefined
    parts.push(`<g transform="translate(${n(box.x)} ${n(box.y)})">${containerMarkup(node, paint, box, summary)}</g>`)
  }
  for (const shown of visibleEdges(view)) parts.push(edgeMarkup(view, view.edges[shown.index], shown, paint, animations))
  for (const node of visible) {
    if (isContainer(node.type)) continue
    const box = absoluteBox(view, node.id)!
    parts.push(`<g transform="translate(${n(box.x)} ${n(box.y)})">${nodeMarkup(node, paint, box)}</g>`)
  }
  parts.push('</g>')
  if (legendBox) {
    const lx = legend === 'top-right' ? width - padding - legendBox.w : padding
    const ly = legend === 'top-right' ? padding : height - padding - legendBox.h
    parts.push(`<g transform="translate(${n(lx)} ${n(ly)})">${legendMarkup(entries, paint, { sans: escapeXml(FONT_SANS), mono: escapeXml(FONT_MONO) })}</g>`)
  }
  parts.push('</svg>')
  return parts.join('')
}

function edgeMarkup(diagram: Diagram, edge: DiagramEdge, between: { from: string; to: string }, paint: Paint, animations: boolean): string {
  const ends = edgeEnds(diagram, between)
  if (!ends) return ''
  const kind = edge.kind ?? 'neutral'
  const style = edge.style ?? 'solid'
  const color = paint.edge[kind]
  const { path, label } = edgeGeometry(edge.route ?? 'orthogonal', ends.source, ends.target, ends.sourceSide, ends.targetSide)
  const dash = STROKE_DASH[style]
  const heads = edgeMarkers(edge)
  const markerAttr = (attr: string, shape: EdgeEnd) => (shape === 'none' ? '' : ` ${attr}="url(#draw-${shape}-${kind})"`)
  const out = [
    paint.glow ? `<path d="${path}" fill="none" stroke="${color}" stroke-width="${STROKE_WIDTH[style] + 2}" stroke-linecap="round" opacity="0.8" filter="url(#draw-glow)"/>` : '',
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="${STROKE_WIDTH[style]}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${markerAttr('marker-start', heads.start)}${markerAttr('marker-end', heads.end)}/>`,
  ]
  if (edge.anim && edge.anim !== 'none') {
    const anim = {
      packets: 'stroke-width="5" stroke-dasharray="0.1 22"',
      flow: 'stroke-width="2" stroke-dasharray="6 6"',
      pulse: 'stroke-width="4" stroke-opacity="0.35"',
    }[edge.anim]
    out.push(`<path d="${path}" fill="none" stroke="${color}" stroke-linecap="round" ${anim}${animations ? ` class="draw-anim-${edge.anim}"` : ''}/>`)
  }
  if (edge.label) {
    const w = estimateTextWidth(edge.label, 11) + 12
    out.push(
      `<g transform="translate(${n(label.x)} ${n(label.y)})"><rect x="${n(-w / 2)}" y="-9.5" width="${n(w)}" height="19" rx="4" fill="${paint.bg}" stroke="${paint.glow ? color : paint.border}"/>` +
        `<text y="3.8" text-anchor="middle" font-family="${escapeXml(FONT_MONO)}" font-size="11" fill="${color}">${escapeXml(edge.label)}</text></g>`,
    )
  }
  return out.join('')
}

/** Reads the diagram source embedded by `renderSvg`, if the SVG has one. */
export function extractEmbeddedSource(svg: string): string | undefined {
  const match = /<metadata[^>]*id="draw-source"[^>]*>([\s\S]*?)<\/metadata>/.exec(svg)
  if (!match) return undefined
  return match[1].replace(/<!\[CDATA\[|\]\]>/g, '')
}
