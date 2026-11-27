import { CONTAINER_SIZE, NODE_SIZE, isContainer } from './catalog.ts'
import type { Diagram, DiagramNode } from './schema.ts'

export interface Point {
  x: number
  y: number
}
export interface Box extends Point {
  w: number
  h: number
}

/** Size of a node, falling back to the default for its kind. */
export function nodeSize(node: DiagramNode): { w: number; h: number } {
  const fallback = isContainer(node.type) ? CONTAINER_SIZE : NODE_SIZE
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
    if (!isContainer(node.type) || exclude.has(node.id)) continue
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
