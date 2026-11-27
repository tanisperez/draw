import { componentInfo, isContainer } from './catalog.ts'
import type { Diagram, DiagramNode } from './schema.ts'

export interface Point {
  x: number
  y: number
}
export interface Box extends Point {
  w: number
  h: number
}

/** Size of a collapsed container's summary card. */
export const COLLAPSED_SIZE = { w: 240, h: 64 }

/** Size of a node, falling back to the default for its kind. */
export function nodeSize(node: DiagramNode): { w: number; h: number } {
  if (node.collapsed && isContainer(node.type)) return COLLAPSED_SIZE
  const fallback = componentInfo(node.type).size
  return { w: node.w ?? fallback.w, h: node.h ?? fallback.h }
}

/** Node box in diagram coordinates. Node `x`/`y` are relative to the container it is in. */
export function absoluteBox(diagram: Diagram, id: string): Box | undefined {
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]))
  let node = byId.get(id)
  if (!node) return undefined
  const box = { x: node.x ?? 0, y: node.y ?? 0, ...nodeSize(node) }
  const seen = new Set([id])
  while (node.in !== undefined && !seen.has(node.in)) {
    seen.add(node.in)
    const parent = byId.get(node.in)
    if (!parent) break
    box.x += parent.x ?? 0
    box.y += parent.y ?? 0
    node = parent
  }
  return box
}

/** Depth of nesting: 0 for a top-level node. */
function depth(diagram: Diagram, id: string): number {
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]))
  let d = 0
  let node = byId.get(id)
  const seen = new Set<string>()
  while (node?.in !== undefined && !seen.has(node.id)) {
    seen.add(node.id)
    d++
    node = byId.get(node.in)
  }
  return d
}

/**
 * The innermost container whose box holds `point`, skipping the nodes in `exclude`
 * (the dragged nodes and their descendants, which cannot contain themselves).
 */
export function containerAt(diagram: Diagram, point: Point, exclude: Set<string> = new Set()): string | undefined {
  let best: { id: string; depth: number } | undefined
  for (const node of diagram.nodes) {
    if (!isContainer(node.type) || node.collapsed || exclude.has(node.id) || isHidden(diagram, node.id)) continue
    const box = absoluteBox(diagram, node.id)!
    const inside = point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h
    if (!inside) continue
    const d = depth(diagram, node.id)
    if (!best || d > best.depth) best = { id: node.id, depth: d }
  }
  return best?.id
}

/** Moves a node into another container (or to the top level) keeping its place on screen. */
export function reparent(diagram: Diagram, id: string, parent: string | undefined): Diagram {
  const node = diagram.nodes.find((n) => n.id === id)
  if (!node || node.in === parent) return diagram
  const box = absoluteBox(diagram, id)!
  const origin = parent === undefined ? { x: 0, y: 0 } : absoluteBox(diagram, parent)!
  return {
    ...diagram,
    nodes: diagram.nodes.map((n) => {
      if (n.id !== id) return n
      const { in: _old, ...rest } = n
      const moved = { ...rest, x: box.x - origin.x, y: box.y - origin.y }
      return parent === undefined ? moved : { ...moved, in: parent }
    }),
  }
}

/** True when the node sits inside a collapsed container, at any depth. */
export function isHidden(diagram: Diagram, id: string): boolean {
  return visibleId(diagram, id) !== id
}

/**
 * The node that stands for `id` on screen: itself, or the outermost collapsed
 * container that holds it.
 */
export function visibleId(diagram: Diagram, id: string): string {
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]))
  let shown = id
  let node = byId.get(id)
  const seen = new Set<string>()
  while (node?.in !== undefined && !seen.has(node.in)) {
    seen.add(node.in)
    const parent = byId.get(node.in)
    if (!parent) break
    if (parent.collapsed) shown = parent.id
    node = parent
  }
  return shown
}

export interface VisibleEdge {
  /** Index into `diagram.edges`. */
  index: number
  from: string
  to: string
}

/**
 * Edges as they show on screen: ends inside collapsed containers move to the
 * container, edges left inside one container disappear and repeats merge.
 */
export function visibleEdges(diagram: Diagram): VisibleEdge[] {
  const seen = new Set<string>()
  const out: VisibleEdge[] = []
  diagram.edges.forEach((edge, index) => {
    const from = visibleId(diagram, edge.from)
    const to = visibleId(diagram, edge.to)
    if (from === to) return
    const rerouted = from !== edge.from || to !== edge.to
    const key = `${from}>${to}`
    if (rerouted && seen.has(key)) return
    seen.add(key)
    out.push({ index, from, to })
  })
  return out
}

/** True when `id` is nested inside `container`, at any depth. */
export function withinContainer(diagram: Diagram, id: string, container: string): boolean {
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]))
  let node = byId.get(id)
  const seen = new Set<string>()
  while (node?.in !== undefined && !seen.has(node.in)) {
    if (node.in === container) return true
    seen.add(node.in)
    node = byId.get(node.in)
  }
  return false
}

/** A side of a node box, where an edge leaves or enters. */
export type Side = 'top' | 'right' | 'bottom' | 'left'

/** Unit vector pointing out of a side. */
export const SIDE_DIRECTION: Record<Side, Point> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
}

/** Middle of a side of a box. */
export function sidePoint(box: Box, side: Side): Point {
  switch (side) {
    case 'top':
      return { x: box.x + box.w / 2, y: box.y }
    case 'right':
      return { x: box.x + box.w, y: box.y + box.h / 2 }
    case 'bottom':
      return { x: box.x + box.w / 2, y: box.y + box.h }
    case 'left':
      return { x: box.x, y: box.y + box.h / 2 }
  }
}

/**
 * The sides an edge from box `a` to box `b` should use: facing sides along the
 * axis where the boxes are further apart, so a node below connects from the
 * bottom and one to the right from the right (GitHub #26).
 */
export function chooseSides(a: Box, b: Box): [Side, Side] {
  const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w))
  const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h))
  const dx = b.x + b.w / 2 - (a.x + a.w / 2)
  const dy = b.y + b.h / 2 - (a.y + a.h / 2)
  // Overlapping boxes (both gaps negative) compare their centre offsets instead.
  const horizontal = gapX >= 0 || gapY >= 0 ? gapX >= gapY : Math.abs(dx) / (a.w + b.w) >= Math.abs(dy) / (a.h + b.h)
  if (horizontal) return dx >= 0 ? ['right', 'left'] : ['left', 'right']
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom']
}
