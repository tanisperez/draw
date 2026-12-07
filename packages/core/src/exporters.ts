import { componentInfo, isContainer, type ShapeId } from './catalog.ts'
import { nodeSize } from './geometry.ts'
import { edgeColor, edgeMarkers, edgeStroke } from './arrows.ts'
import { lightPaint } from './paint.ts'
import type { Diagram, DiagramNode, EdgeEnd } from './schema.ts'

/**
 * Escape hatches from the "Importar draw.io y compartir" board: plain .drawio
 * (basic shapes and labels, no Draw icons) and Mermaid flowcharts.
 */

const attr = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#xa;')

const DRAWIO_SHAPES: Partial<Record<ShapeId, string>> = {
  cylinder: 'shape=cylinder3;boundedLbl=1;size=12;',
  hexagon: 'shape=hexagon;perimeter=hexagonPerimeter2;size=0.1;',
  ellipse: 'ellipse;',
  parallelogram: 'shape=parallelogram;perimeter=parallelogramPerimeter;size=0.08;',
  cloud: 'ellipse;shape=cloud;',
  pill: 'rounded=1;arcSize=50;',
  window: 'rounded=1;arcSize=8;',
  bucket: 'shape=cylinder3;boundedLbl=1;size=8;',
}

const DRAWIO_ARROWS: Record<EdgeEnd, string> = {
  filled: 'block;endFill=1',
  open: 'open;endFill=0',
  block: 'block;endFill=0',
  dot: 'oval;endFill=1',
  circle: 'oval;endFill=0',
  diamond: 'diamond;endFill=1',
  'diamond-open': 'diamond;endFill=0',
  one: 'ERmandOne;endFill=0',
  many: 'ERmany;endFill=0',
  none: 'none',
}

function drawioArrow(side: 'start' | 'end', shape: EdgeEnd): string {
  const [arrow, fill] = DRAWIO_ARROWS[shape].split(';')
  return `${side}Arrow=${arrow};${fill ? `${side}Fill=${fill.split('=')[1]};` : ''}`
}

function drawioStyle(node: DiagramNode): string {
  const info = componentInfo(node.type)
  const cat = lightPaint.category[info.category]
  if (isContainer(node.type)) {
    const dashed = info.container === 'namespace' || info.container === 'group' ? 'dashed=1;' : ''
    return `rounded=1;arcSize=4;container=1;collapsible=0;whiteSpace=wrap;html=1;align=left;verticalAlign=top;spacingLeft=10;spacingTop=4;fillColor=none;strokeColor=${cat.border};${dashed}fontColor=#5c606e;`
  }
  return `${DRAWIO_SHAPES[info.shape] ?? 'rounded=1;'}whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=${cat.border};fontColor=#1b1c22;`
}

/** Uncompressed draw.io document of the diagram. */
export function exportDrawio(diagram: Diagram): string {
  const ids = new Map(diagram.nodes.map((n, i) => [n.id, `n${i + 2}`]))
  const cells: string[] = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
  for (const node of diagram.nodes) {
    const size = nodeSize(node)
    const label = node.label ?? componentInfo(node.type).name
    const value = node.sub ? `${attr(label)}&lt;br&gt;&lt;font color=&quot;#5c606e&quot; style=&quot;font-size:11px&quot;&gt;${attr(node.sub)}&lt;/font&gt;` : attr(label)
    const parent = node.in !== undefined ? ids.get(node.in) ?? '1' : '1'
    cells.push(
      `<mxCell id="${ids.get(node.id)}" value="${value}" style="${drawioStyle(node)}" vertex="1" parent="${parent}">` +
        `<mxGeometry x="${node.x ?? 0}" y="${node.y ?? 0}" width="${size.w}" height="${size.h}" as="geometry"/></mxCell>`,
    )
  }
  diagram.edges.forEach((edge, i) => {
    const color = edgeColor(edge, lightPaint)
    const { start, end } = edgeMarkers(edge)
    const stroke = edgeStroke(edge)
    const dash = stroke.dash === 'dashed' ? 'dashed=1;' : stroke.dash === 'dotted' ? 'dashed=1;dashPattern=1 4;' : ''
    const width = `strokeWidth=${stroke.width};`
    const route = edge.route === 'straight' ? 'edgeStyle=none;' : edge.route === 'curve' ? 'curved=1;' : 'edgeStyle=orthogonalEdgeStyle;rounded=1;'
    const style = `${route}html=1;strokeColor=${color};${width}${dash}${drawioArrow('start', start)}${drawioArrow('end', end)}fontColor=${color};`
    cells.push(
      `<mxCell id="e${i}" value="${attr(edge.label ?? '')}" style="${style}" edge="1" parent="1" source="${ids.get(edge.from)}" target="${ids.get(edge.to)}">` +
        `<mxGeometry relative="1" as="geometry"/></mxCell>`,
    )
  })
  const name = attr(diagram.title ?? 'Draw')
  return `<mxfile host="Draw"><diagram name="${name}" id="draw"><mxGraphModel grid="1" gridSize="8"><root>${cells.join('')}</root></mxGraphModel></diagram></mxfile>\n`
}

const MERMAID_SHAPES: Partial<Record<ShapeId, [string, string]>> = {
  cylinder: ['[(', ')]'],
  bucket: ['[(', ')]'],
  hexagon: ['{{', '}}'],
  pill: ['([', '])'],
  ellipse: ['([', '])'],
  parallelogram: ['[/', '/]'],
  cloud: ['((', '))'],
}

/** Text inside a Mermaid shape: quoted, with quotes replaced by their entity. */
const mermaidText = (text: string) => `"${text.replace(/"/g, '#quot;')}"`
const mermaidId = (id: string) => id.replace(/[^A-Za-z0-9_]/g, '_')

/** Mermaid flowchart of the diagram, with containers as subgraphs. */
export function exportMermaid(diagram: Diagram): string {
  const lines = ['flowchart LR']
  const children = new Map<string | undefined, DiagramNode[]>()
  for (const node of diagram.nodes) {
    const list = children.get(node.in) ?? []
    list.push(node)
    children.set(node.in, list)
  }
  const emit = (parent: string | undefined, indent: string) => {
    for (const node of children.get(parent) ?? []) {
      const label = node.label ?? componentInfo(node.type).name
      const text = node.sub ? `${label}<br/><small>${node.sub}</small>` : label
      if (isContainer(node.type)) {
        lines.push(`${indent}subgraph ${mermaidId(node.id)}[${mermaidText(label)}]`)
        emit(node.id, `${indent}  `)
        lines.push(`${indent}end`)
      } else {
        const [open, close] = MERMAID_SHAPES[componentInfo(node.type).shape] ?? ['[', ']']
        lines.push(`${indent}${mermaidId(node.id)}${open}${mermaidText(text)}${close}`)
      }
    }
  }
  emit(undefined, '  ')
  const colors: string[] = []
  diagram.edges.forEach((edge) => {
    const { start } = edgeMarkers(edge)
    const both = start !== 'none'
    const stroke = edgeStroke(edge)
    const arrow = stroke.dash !== 'solid' ? (both ? '<-.->' : '-.->') : stroke.width >= 3 ? (both ? '<==>' : '==>') : both ? '<-->' : '-->'
    const label = edge.label ? `|${mermaidText(edge.label)}|` : ''
    lines.push(`  ${mermaidId(edge.from)} ${arrow}${label} ${mermaidId(edge.to)}`)
    colors.push(edgeColor(edge, lightPaint))
  })
  // Edge colors (tone or meaning), in the order the links were written.
  colors.forEach((color, i) => lines.push(`  linkStyle ${i} stroke:${color},stroke-width:2px`))
  return lines.join('\n') + '\n'
}
