import { useState } from 'react'
import { Background, BackgroundVariant, ReactFlow, type OnNodeDrag, type OnNodesChange, type OnSelectionChangeFunc } from '@xyflow/react'
import { useEditor } from '../store.ts'
import { ComponentNode } from './ComponentNode.tsx'
import { ContainerNode } from './ContainerNode.tsx'
import { EdgeMarkers, PiantaEdge } from './PiantaEdge.tsx'
import { toFlowEdges, toFlowNodes, type PiantaEdge as PiantaEdgeType, type PiantaNode } from './toFlow.ts'

const nodeTypes = { component: ComponentNode, container: ContainerNode }
const edgeTypes = { pianta: PiantaEdge }

export function Canvas() {
  const diagram = useEditor((s) => s.diagram)
  const selectedId = useEditor((s) => s.selectedId)
  const updateNode = useEditor((s) => s.updateNode)
  const select = useEditor((s) => s.select)
  const locked = useEditor((s) => s.issues.length > 0)

  // Local copy so dragging stays smooth; the model is updated when a drag ends.
  const [nodes, setNodes] = useState<PiantaNode[]>(() => toFlowNodes(diagram, selectedId))
  const [edges, setEdges] = useState<PiantaEdgeType[]>(() => toFlowEdges(diagram))
  // Resync when the model changes (code panel or inspector), adjusting state during render.
  const [syncedDiagram, setSyncedDiagram] = useState(diagram)
  if (syncedDiagram !== diagram) {
    setSyncedDiagram(diagram)
    setNodes(toFlowNodes(diagram, selectedId))
    setEdges(toFlowEdges(diagram))
  }

  const onNodesChange: OnNodesChange<PiantaNode> = (changes) => setNodes((current) => changes.applyTo(current))
  const onNodeDragStop: OnNodeDrag<PiantaNode> = (_event, _node, dragged) => {
    for (const node of dragged) {
      updateNode(node.id, { x: Math.round(node.position.x), y: Math.round(node.position.y) })
    }
  }
  const onSelectionChange: OnSelectionChangeFunc<PiantaNode, PiantaEdgeType> = ({ nodes: selected }) => {
    select(selected[0]?.id ?? null)
  }

  return (
    <>
      <EdgeMarkers />
      <ReactFlow<PiantaNode, PiantaEdgeType>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={onNodeDragStop}
        onSelectionChange={onSelectionChange}
        // Deleting is not wired to the model yet, so the key stays off to keep canvas and YAML in sync.
        deleteKeyCode={null}
        nodesDraggable={!locked}
        snapToGrid
        snapGrid={[8, 8]}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.2}
        maxZoom={4}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1.6} color="var(--grid-dot)" />
      </ReactFlow>
    </>
  )
}
