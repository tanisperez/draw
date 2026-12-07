import { SIDE_DIRECTION, type Point, type Side } from './geometry.ts'
import type { Paint } from './paint.ts'
import type { DiagramEdge, EdgeDash, EdgeEnd, HeadSize } from './schema.ts'

/**
 * Arrow looks from the "Flechas" board: stroke width and dash apart, heads
 * that grow with the width, and the older `style` field still honoured.
 */

const n = (value: number) => Number(value.toFixed(2)).toString()

/** Width and dash of an edge, reading the older `style` when the new fields are absent. */
export function edgeStroke(edge: DiagramEdge): { width: number; dash: EdgeDash } {
  const width = edge.width ?? (edge.style === 'thick' ? 3.5 : edge.style === 'thin' ? 1.25 : 2)
  const dash = edge.dash ?? (edge.style === 'dashed' || edge.style === 'dotted' ? edge.style : 'solid')
  return { width, dash }
}

/** `stroke-dasharray` for a dash at a width: 7 5 and 0.1 5 at the default 2 px, longer for thicker lines. */
export function dashArray(dash: EdgeDash, width: number): string | undefined {
  if (dash === 'dashed') return `${n(4 + 1.5 * width)} ${n(3 + width)}`
  if (dash === 'dotted') return `0.1 ${n(1 + 2 * width)}`
  return undefined
}

const HEAD_FACTOR: Record<HeadSize, number> = { small: 0.75, auto: 1, large: 1.5 }

/** Length of an arrowhead: 8 + 3 × width, scaled by `head`. 14 px at the default width. */
export function headLength(edge: DiagramEdge): number {
  return (8 + 3 * edgeStroke(edge).width) * HEAD_FACTOR[edge.head ?? 'auto']
}

/** The markers an edge shows at each end, resolving the defaults and `both`. */
export function edgeMarkers(edge: DiagramEdge): { start: EdgeEnd; end: EdgeEnd } {
  const end = edge.end ?? 'filled'
  return { start: edge.start ?? (edge.both ? end : 'none'), end }
}

/** Line color of an edge: its tone when it has one, else the color of its kind. */
export function edgeColor(edge: DiagramEdge, paint: Paint): string {
  return edge.color ? paint.tone[edge.color].base : paint.edge[edge.kind ?? 'neutral']
}

/** Whether an edge glows: its own `glow` wins, else the diagram decides. */
export function edgeGlows(edge: DiagramEdge, paint: Paint): boolean {
  return edge.glow ?? paint.glow === true
}

interface Head {
  art: string
  height: number
  /** How far the line stops before the end point, so hollow heads stay hollow. */
  inset: number
}

/** Artwork of a head pointing right, in a box `s` long with its tip at x = s. */
function headArt(shape: EdgeEnd, s: number, w: number, color: string, bg: string): Head | undefined {
  const line = `fill="none" stroke="${color}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"`
  const hollow = `fill="${bg}" stroke="${color}" stroke-width="${n(w)}" stroke-linejoin="round"`
  const h = w / 2
  switch (shape) {
    case 'filled':
      return { art: `<path d="M0 0 L${n(s)} ${n(s / 2)} L0 ${n(s)} Z" fill="${color}"/>`, height: s, inset: s }
    case 'open':
      return { art: `<path d="M${n(s * 0.1)} 0 L${n(s)} ${n(s / 2)} L${n(s * 0.1)} ${n(s)}" ${line}/>`, height: s, inset: 0 }
    case 'block':
      return { art: `<path d="M${n(h)} ${n(h)} L${n(s - h)} ${n(s / 2)} L${n(h)} ${n(s - h)} Z" ${hollow}/>`, height: s, inset: s }
    case 'dot': {
      const r = s * 0.36
      return { art: `<circle cx="${n(s - r)}" cy="${n(r)}" r="${n(r)}" fill="${color}"/>`, height: 2 * r, inset: 2 * r }
    }
    case 'circle': {
      const r = s * 0.36
      return { art: `<circle cx="${n(s - r)}" cy="${n(r)}" r="${n(r - h)}" ${hollow}/>`, height: 2 * r, inset: 2 * r }
    }
    case 'diamond': {
      const H = s * 0.8
      return { art: `<path d="M${n(s)} ${n(H / 2)} L${n(s / 2)} 0 L0 ${n(H / 2)} L${n(s / 2)} ${n(H)} Z" fill="${color}"/>`, height: H, inset: s }
    }
    case 'diamond-open': {
      const H = s * 0.8
      return {
        art: `<path d="M${n(s - h)} ${n(H / 2)} L${n(s / 2)} ${n(h)} L${n(h)} ${n(H / 2)} L${n(s / 2)} ${n(H - h)} Z" ${hollow}/>`,
        height: H,
        inset: s,
      }
    }
    case 'one':
      return { art: `<path d="M${n(s * 0.07)} 0 V${n(s)} M${n(s * 0.5)} 0 V${n(s)}" ${line}/>`, height: s, inset: 0 }
    case 'many': {
      const H = s * 1.15
      return { art: `<path d="M0 ${n(H / 2)} L${n(s)} 0 M0 ${n(H / 2)} L${n(s)} ${n(H)}" ${line}/>`, height: H, inset: 0 }
    }
    case 'none':
      return undefined
  }
}

/** How far the line of an edge stops short of each end, for its heads. */
export function headInsets(edge: DiagramEdge): { start: number; end: number } {
  const s = headLength(edge)
  const w = edgeStroke(edge).width
  const { start, end } = edgeMarkers(edge)
  return { start: headArt(start, s, w, '', '')?.inset ?? 0, end: headArt(end, s, w, '', '')?.inset ?? 0 }
}

/**
 * Id of the marker for one head of an edge, the same for every edge that
 * looks alike, or undefined for no head.
 */
export function headId(shape: EdgeEnd, edge: DiagramEdge, color: string, at: 'start' | 'end'): string | undefined {
  if (shape === 'none') return undefined
  const look = `${color}-${n(headLength(edge))}-${n(edgeStroke(edge).width)}`.replace(/[^a-zA-Z0-9.-]/g, '').replace(/\./g, '_')
  return `draw-${shape}-${at}-${look}`
}

/**
 * SVG `<marker>` for one head of an edge. It sits at the trimmed end of the
 * line (`headInsets`) so the tip lands on the node. Start heads are drawn
 * turned round instead of using `auto-start-reverse`, which resvg ignores.
 */
export function headMarker(id: string, shape: EdgeEnd, edge: DiagramEdge, color: string, bg: string, at: 'start' | 'end'): string {
  const s = headLength(edge)
  const w = edgeStroke(edge).width
  const head = headArt(shape, s, w, color, bg)
  if (!head) return ''
  const refX = s - head.inset
  const refY = head.height / 2
  const art = at === 'start' ? `<g transform="rotate(180 ${n(refX)} ${n(refY)})">${head.art}</g>` : head.art
  return `<marker id="${id}" refX="${n(refX)}" refY="${n(refY)}" markerWidth="${n(s)}" markerHeight="${n(head.height)}" markerUnits="userSpaceOnUse" orient="auto" overflow="visible">${art}</marker>`
}

/** Small preview of a head for menus: a short line ending in it, `width` × 14 px. */
export function headPreview(shape: EdgeEnd, color: string, bg: string, width = 36): string {
  const edge: DiagramEdge = { from: 'a', to: 'b', width: 1.6, head: 'small' }
  const s = headLength(edge)
  const head = headArt(shape, s, 1.6, color, bg)
  const tip = width - 2
  const lineEnd = head ? tip - head.inset : tip
  const art = head ? `<g transform="translate(${n(tip - s)} ${n(7 - head.height / 2)})">${head.art}</g>` : ''
  return `<path d="M2 7 H${n(lineEnd)}" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>${art}`
}

/** Moves the ends of an edge back along their way in, by the head insets. */
export function trimEnds(
  edge: DiagramEdge,
  source: Point,
  target: Point,
  sourceSide: Side,
  targetSide: Side,
): { source: Point; target: Point } {
  const { start, end } = headInsets(edge)
  if (start === 0 && end === 0) return { source, target }
  const straight = (edge.route ?? 'orthogonal') === 'straight'
  const length = Math.hypot(target.x - source.x, target.y - source.y) || 1
  // A straight line comes in along itself; the others leave and arrive square to the side.
  const along = { x: (target.x - source.x) / length, y: (target.y - source.y) / length }
  const ds = straight ? along : SIDE_DIRECTION[sourceSide]
  const dt = straight ? { x: -along.x, y: -along.y } : SIDE_DIRECTION[targetSide]
  // Never trim past half the gap, so very short edges keep a stub of line.
  const cap = length / 2
  const a = Math.min(start, cap)
  const b = Math.min(end, cap)
  return { source: { x: source.x + ds.x * a, y: source.y + ds.y * a }, target: { x: target.x + dt.x * b, y: target.y + dt.y * b } }
}
