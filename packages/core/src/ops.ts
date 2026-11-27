import type { Diagram, DiagramEdge, DiagramNode } from './schema.ts'

/**
 * Pure edit operations on a diagram. Each returns a new diagram and leaves the
 * input untouched, so the editor can keep previous versions for undo.
 */

/** Returns an id based on `base` that no node uses yet: `kafka`, `kafka-2`, `kafka-3`... */
export function uniqueId(diagram: Diagram, base: string): string {
  const clean = base.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'node'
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
