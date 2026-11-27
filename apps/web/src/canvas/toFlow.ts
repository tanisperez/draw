import type { Edge, Node } from '@xyflow/react'
import { isContainer, nodeSize, type Diagram, type DiagramEdge, type DiagramNode } from '@pianta/core'
import type { Selection } from '../store.ts'

export type PiantaNodeData = { node: DiagramNode }
export type PiantaEdgeData = { edge: DiagramEdge; index: number }
export type PiantaNode = Node<PiantaNodeData, 'component' | 'container'>
export type PiantaEdge = Edge<PiantaEdgeData, 'pianta'>

export const edgeId = (index: number) => `e${index}`
export const edgeIndex = (id: string) => Number(id.slice(1))

/** Orders nodes so every container comes before the nodes nested in it, as React Flow requires. */
function parentsFirst(nodes: DiagramNode[]): DiagramNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const depth = (n: DiagramNode, seen = new Set<string>()): number => {
    if (!n.in || seen.has(n.id)) return 0
    seen.add(n.id)
    const parent = byId.get(n.in)
    return parent ? 1 + depth(parent, seen) : 0
  }
  return [...nodes].sort((a, b) => depth(a) - depth(b))
}

export function toFlowNodes(diagram: Diagram, selection: Selection): PiantaNode[] {
  const selected = new Set(selection.nodes)
  return parentsFirst(diagram.nodes).map((node) => {
    const container = isContainer(node.type)
    const size = nodeSize(node)
    return {
      id: node.id,
      type: container ? 'container' : 'component',
      position: { x: node.x ?? 0, y: node.y ?? 0 },
      width: size.w,
      height: size.h,
      parentId: node.in,
      selected: selected.has(node.id),
      zIndex: container ? 0 : 1,
      data: { node },
    }
  })
}

export function toFlowEdges(diagram: Diagram, selection: Selection): PiantaEdge[] {
  const selected = new Set(selection.edges)
  return diagram.edges.map((edge, index) => ({
    id: edgeId(index),
    type: 'pianta',
    source: edge.from,
    target: edge.to,
    selected: selected.has(index),
    data: { edge, index },
  }))
}
