import { useEffect, useState, type DragEvent } from 'react'
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  ReactFlow,
  useReactFlow,
  type OnConnect,
  type OnEdgesChange,
  type OnNodeDrag,
  type OnNodesChange,
  type OnSelectionChangeFunc,
} from '@xyflow/react'
import { useEditor } from '../store.ts'
import { COMPONENT_MIME } from './dnd.ts'
import { hasUnsavedChanges, openSource } from '../document.ts'
import { ComponentNode } from './ComponentNode.tsx'
import { ContainerNode } from './ContainerNode.tsx'
import { EdgeMarkers, PiantaEdge } from './PiantaEdge.tsx'
import { edgeIndex, toFlowEdges, toFlowNodes, type PiantaEdge as PiantaEdgeType, type PiantaNode } from './toFlow.ts'

const nodeTypes = { component: ComponentNode, container: ContainerNode }
const edgeTypes = { pianta: PiantaEdge }
const fitOptions = { padding: 0.15, maxZoom: 1.25 }

export function Canvas() {
  const diagram = useEditor((s) => s.diagram)
  const locked = useEditor((s) => s.issues.length > 0)
  const { screenToFlowPosition, fitView } = useReactFlow()
  const documentVersion = useEditor((s) => s.documentVersion)
  useEffect(() => {
    if (documentVersion === 0) return
    // Wait a frame so React Flow has measured the new nodes.
    const frame = requestAnimationFrame(() => void fitView(fitOptions))
    return () => cancelAnimationFrame(frame)
  }, [documentVersion, fitView])

  // Local copy so dragging stays smooth; the model is updated when a drag ends.
  const [nodes, setNodes] = useState<PiantaNode[]>(() => toFlowNodes(diagram, useEditor.getState().selection))
  const [edges, setEdges] = useState<PiantaEdgeType[]>(() => toFlowEdges(diagram, useEditor.getState().selection))
  // Resync when the model changes (code panel, inspector, undo), adjusting state during render.
  const [syncedDiagram, setSyncedDiagram] = useState(diagram)
  if (syncedDiagram !== diagram) {
    const selection = useEditor.getState().selection
    setSyncedDiagram(diagram)
    setNodes(toFlowNodes(diagram, selection))
    setEdges(toFlowEdges(diagram, selection))
  }

  const onNodesChange: OnNodesChange<PiantaNode> = (changes) => setNodes((current) => changes.applyTo(current))
  const onEdgesChange: OnEdgesChange<PiantaEdgeType> = (changes) => setEdges((current) => changes.applyTo(current))

  const onNodeDragStop: OnNodeDrag<PiantaNode> = (_event, _node, dragged) => {
    useEditor.getState().moveNodes(dragged.map((n) => ({ id: n.id, x: n.position.x, y: n.position.y })))
  }
  const onSelectionChange: OnSelectionChangeFunc<PiantaNode, PiantaEdgeType> = ({ nodes: n, edges: e }) => {
    useEditor.getState().select({ nodes: n.map((x) => x.id), edges: e.map((x) => edgeIndex(x.id)) })
  }
  const onConnect: OnConnect = ({ source, target }) => useEditor.getState().connect(source, target)

  const onDragOver = (event: DragEvent) => {
    const types = event.dataTransfer.types
    if (!types.includes(COMPONENT_MIME) && !types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }
  const onDrop = (event: DragEvent) => {
    const file = event.dataTransfer.files[0]
    if (file) {
      event.preventDefault()
      if (hasUnsavedChanges() && !window.confirm('El diagrama actual tiene cambios sin guardar en un archivo. ¿Abrir ' + file.name + '?')) return
      void file.text().then((text) => openSource(text, file.name))
      return
    }
    const type = event.dataTransfer.getData(COMPONENT_MIME)
    if (!type) return
    event.preventDefault()
    const at = screenToFlowPosition({ x: event.clientX, y: event.clientY })
    // The pointer holds the component by its center.
    useEditor.getState().addComponent(type, { x: at.x - 96, y: at.y - 32 })
  }

  return (
    <div className="canvas-host" onDragOver={onDragOver} onDrop={onDrop}>
      <EdgeMarkers />
      {diagram.nodes.length === 0 && (
        <div className="canvas-empty">
          <strong>Diagrama vacío</strong>
          <span>Arrastra un componente desde la biblioteca, escribe YAML en el panel de código o suelta aquí un archivo .pianta.yaml.</span>
        </div>
      )}
      <ReactFlow<PiantaNode, PiantaEdgeType>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={onNodeDragStop}
        onSelectionChange={onSelectionChange}
        onConnect={onConnect}
        connectionLineType={ConnectionLineType.SmoothStep}
        // Deleting goes through the editor shortcuts so the model stays the source of truth.
        deleteKeyCode={null}
        nodesDraggable={!locked}
        nodesConnectable={!locked}
        snapToGrid
        snapGrid={[8, 8]}
        fitView
        fitViewOptions={fitOptions}
        minZoom={0.2}
        maxZoom={4}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1.6} color="var(--grid-dot)" />
      </ReactFlow>
    </div>
  )
}
