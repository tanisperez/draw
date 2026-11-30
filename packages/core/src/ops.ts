import { absoluteBox, visibleId } from './geometry.ts'
import type { Diagram, DiagramEdge, DiagramNode } from './schema.ts'

/**
 * Pure edit operations on a diagram. Each returns a new diagram and leaves the
 * input untouched, so the editor can keep previous versions for undo.
 */

/** Returns an id based on `base` that no node uses yet: `kafka`, `kafka-2`, `kafka-3`... */
export function uniqueId(diagram: Diagram, base: string): string {
  // Accents go first, so "Caché" becomes "cache" rather than "cach".
  const clean = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'node'
  const taken = new Set(diagram.nodes.map((n) => n.id))
  if (!taken.has(clean)) return clean
  let i = 2
  while (taken.has(`${clean}-${i}`)) i++
  return `${clean}-${i}`
}

export function addNode(diagram: Diagram, node: DiagramNode): Diagram {
  return { ...diagram, nodes: [...diagram.nodes, node] }
}

export function updateNode(diagram: Diagram, id: string, patch: Partial<DiagramNode>): Diagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => (node.id === id ? dropUndefined({ ...node, ...patch }) : node)),
  }
}

/** Ids of the given nodes plus everything nested inside them, at any depth. */
export function withDescendants(diagram: Diagram, ids: Iterable<string>): Set<string> {
  const result = new Set(ids)
  let grew = true
  while (grew) {
    grew = false
    for (const node of diagram.nodes) {
      if (node.in !== undefined && result.has(node.in) && !result.has(node.id)) {
        result.add(node.id)
        grew = true
      }
    }
  }
  return result
}

/** Removes nodes, their nested nodes and every edge touching any of them. */
export function removeNodes(diagram: Diagram, ids: Iterable<string>): Diagram {
  const gone = withDescendants(diagram, ids)
  return {
    ...diagram,
    // Comments on removed nodes go with them.
    ...(diagram.comments ? { comments: diagram.comments.filter((c) => !gone.has(c.on)) } : {}),
    // Presentation steps forget removed nodes.
    ...(diagram.steps ? { steps: diagram.steps.map((s) => ({ ...s, focus: s.focus.filter((id) => !gone.has(id)) })) } : {}),
    nodes: diagram.nodes.filter((n) => !gone.has(n.id)),
    edges: diagram.edges.filter((e) => !gone.has(e.from) && !gone.has(e.to)),
  }
}

export function addEdge(diagram: Diagram, edge: DiagramEdge): Diagram {
  return { ...diagram, edges: [...diagram.edges, edge] }
}

export function updateEdge(diagram: Diagram, index: number, patch: Partial<DiagramEdge>): Diagram {
  return {
    ...diagram,
    edges: diagram.edges.map((edge, i) => (i === index ? dropUndefined({ ...edge, ...patch }) : edge)),
  }
}

export function removeEdges(diagram: Diagram, indexes: Iterable<number>): Diagram {
  const gone = new Set(indexes)
  return { ...diagram, edges: diagram.edges.filter((_, i) => !gone.has(i)) }
}

/** Keys set to `undefined` by a patch are removed, so they do not show up in the YAML. */
function dropUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T
}

/**
 * The selected nodes, everything nested in them and the edges among them, as a
 * standalone diagram. Nodes whose container is not copied get absolute coordinates.
 */
export function extractFragment(diagram: Diagram, ids: Iterable<string>): Diagram {
  const keep = withDescendants(diagram, ids)
  const nodes = diagram.nodes
    .filter((n) => keep.has(n.id))
    .map((n) => {
      if (n.in === undefined || keep.has(n.in)) return n
      const box = absoluteBox(diagram, n.id)!
      const { in: _parent, ...rest } = n
      return { ...rest, x: box.x, y: box.y }
    })
  const edges = diagram.edges.filter((e) => keep.has(e.from) && keep.has(e.to))
  return { draw: 1, nodes, edges }
}

/**
 * Adds a fragment to the diagram, renaming ids that are taken and moving the
 * top-level pasted nodes by `offset`. Returns the new diagram and the new ids.
 */
export function insertFragment(diagram: Diagram, fragment: Diagram, offset: { x: number; y: number }): { diagram: Diagram; ids: string[] } {
  let next = diagram
  const rename = new Map<string, string>()
  for (const node of fragment.nodes) {
    const id = uniqueId(next, node.id)
    rename.set(node.id, id)
    // Reserve the id at once so two pasted nodes never get the same one.
    next = { ...next, nodes: [...next.nodes, { id, type: node.type }] }
  }
  const pasted = fragment.nodes.map((node) => {
    const parent = node.in !== undefined ? rename.get(node.in) : undefined
    const moved = parent === undefined ? { x: (node.x ?? 0) + offset.x, y: (node.y ?? 0) + offset.y } : {}
    const { in: _parent, ...rest } = node
    return { ...rest, ...moved, id: rename.get(node.id)!, ...(parent !== undefined ? { in: parent } : {}) }
  })
  const edges = fragment.edges.map((e) => ({ ...e, from: rename.get(e.from)!, to: rename.get(e.to)! }))
  return {
    diagram: { ...diagram, nodes: [...diagram.nodes, ...pasted], edges: [...diagram.edges, ...edges] },
    ids: pasted.map((n) => n.id),
  }
}

/**
 * Moves an edge to new ends picked on screen. An end that still points at the
 * node standing for the old one (a collapsed container) keeps its real target,
 * so reconnecting one end never rewrites the other.
 */
export function reconnectEdge(diagram: Diagram, index: number, from: string, to: string): Diagram {
  const edge = diagram.edges[index]
  if (!edge) return diagram
  const keep = (old: string, next: string) => (next === visibleId(diagram, old) ? old : next)
  return updateEdge(diagram, index, { from: keep(edge.from, from), to: keep(edge.to, to) })
}

export type Arrange = 'front' | 'forward' | 'backward' | 'back'

/**
 * Changes which nodes draw on top. The order of `nodes` is the drawing order, so
 * this only moves the given nodes in that list: to either end, or one step past
 * their next unselected neighbor. Returns the same diagram when nothing moves.
 */
export function arrangeNodes(diagram: Diagram, ids: Iterable<string>, where: Arrange): Diagram {
  const moving = new Set(ids)
  const nodes = [...diagram.nodes]
  if (where === 'front' || where === 'back') {
    const picked = nodes.filter((n) => moving.has(n.id))
    const rest = nodes.filter((n) => !moving.has(n.id))
    const next = where === 'front' ? [...rest, ...picked] : [...picked, ...rest]
    return next.every((n, i) => n === diagram.nodes[i]) ? diagram : { ...diagram, nodes: next }
  }
  let changed = false
  const swap = (i: number, j: number) => {
    ;[nodes[i], nodes[j]] = [nodes[j], nodes[i]]
    changed = true
  }
  if (where === 'forward') {
    for (let i = nodes.length - 2; i >= 0; i--) if (moving.has(nodes[i].id) && !moving.has(nodes[i + 1].id)) swap(i, i + 1)
  } else {
    for (let i = 1; i < nodes.length; i++) if (moving.has(nodes[i].id) && !moving.has(nodes[i - 1].id)) swap(i, i - 1)
  }
  return changed ? { ...diagram, nodes } : diagram
}
