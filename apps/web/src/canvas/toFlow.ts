import type { Edge, Node } from '@xyflow/react'
import { collapsedSummary, edgeEnds, isContainer, isHidden, nodeSize, visibleEdges, type Diagram, type DiagramEdge, type DiagramNode } from '@draw/core'
import { VIEWS, type Selection, type ViewId } from '../store.ts'

export type DrawNodeData = { node: DiagramNode; summary?: string }
export type DrawEdgeData = { edge: DiagramEdge; index: number; dimmed: boolean }
export type DrawNode = Node<DrawNodeData, 'component' | 'container'>
export type DrawEdge = Edge<DrawEdgeData, 'draw'>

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

/** Edge kinds shown by a view, or null for all. */
function viewKinds(view: ViewId): Set<string> | null {
  const kinds = VIEWS[view].kinds
  return kinds ? new Set<string>(kinds) : null
}

export function toFlowNodes(diagram: Diagram, selection: Selection, view: ViewId = 'all', focus?: Set<string>): DrawNode[] {
  const selected = new Set(selection.nodes)
  const kinds = viewKinds(view)
  // In a view, components that take part in none of its connections fade out.
  const active = new Set<string>()
  if (kinds) for (const e of diagram.edges) if (kinds.has(e.kind ?? 'neutral')) active.add(e.from).add(e.to)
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
      // Presenting: what is not in focus fades; containers stay as context.
      className: (kinds && !container && !active.has(node.id)) || (focus && !container && !focus.has(node.id)) ? 'is-dimmed' : undefined,
      hidden: isHidden(diagram, node.id),
      data: { node, ...(node.collapsed ? { summary: collapsedSummary(diagram, node.id) } : {}) },
    }
  })
}

export function toFlowEdges(diagram: Diagram, selection: Selection, view: ViewId = 'all', focus?: Set<string>): DrawEdge[] {
  const selected = new Set(selection.edges)
  const kinds = viewKinds(view)
  // Ends inside collapsed containers attach to the container.
  return visibleEdges(diagram).map(({ index, from, to }) => {
    // The sides come from core, the same choice the exports make.
    const ends = edgeEnds(diagram, { from, to })
    const dimmed = Boolean((kinds && !kinds.has(diagram.edges[index].kind ?? 'neutral')) || (focus && !(focus.has(from) && focus.has(to))))
    return {
      id: edgeId(index),
      type: 'draw' as const,
      source: from,
      target: to,
      sourceHandle: ends?.sourceSide ?? 'right',
      targetHandle: ends?.targetSide ?? 'left',
      selected: selected.has(index),
      className: dimmed ? 'is-dimmed' : undefined,
      // The label lives in another layer, so it needs the flag to fade with its edge.
      data: { edge: diagram.edges[index], index, dimmed },
    }
  })
}
