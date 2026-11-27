import type { Edge, Node } from '@xyflow/react'
import type { Diagram, DiagramEdge, DiagramNode } from '@pianta/core'
import { componentInfo } from './catalog.ts'

export const NODE_W = 192
export const NODE_H = 64

export type PiantaNodeData = { node: DiagramNode }
export type PiantaEdgeData = { edge: DiagramEdge }
export type PiantaNode = Node<PiantaNodeData, 'component' | 'container'>
export type PiantaEdge = Edge<PiantaEdgeData, 'pianta'>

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

export function toFlowNodes(diagram: Diagram, selectedId: string | null): PiantaNode[] {
  return parentsFirst(diagram.nodes).map((node) => {
    const container = componentInfo(node.type).container === true
    return {
      id: node.id,
      type: container ? 'container' : 'component',
      position: { x: node.x ?? 0, y: node.y ?? 0 },
      width: node.w ?? NODE_W,
      height: node.h ?? NODE_H,
      parentId: node.in,
      extent: node.in ? 'parent' : undefined,
      selected: node.id === selectedId,
      zIndex: container ? 0 : 1,
      data: { node },
    }
  })
}

export function toFlowEdges(diagram: Diagram): PiantaEdge[] {
  return diagram.edges.map((edge, i) => ({
    id: `e${i}-${edge.from}-${edge.to}`,
    type: 'pianta',
    source: edge.from,
    target: edge.to,
    data: { edge },
  }))
}
