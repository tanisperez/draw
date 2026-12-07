import { useEffect, useState, type DragEvent } from 'react'
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  ConnectionMode,
  ReactFlow,
  useReactFlow,
  useReactFlowStoreApi,
  type OnConnect,
  type OnReconnect,
  type OnEdgesChange,
  type OnNodeDrag,
  type OnNodesChange,
  type OnSelectionChangeFunc,
} from '@xyflow/react'
import { colorTheme, withDescendants } from '@draw/core'
import { useEditor } from '../store.ts'
import { COMPONENT_MIME } from './dnd.ts'
import { useUi } from '../ui.ts'
import { CanvasToolbar } from './CanvasToolbar.tsx'
import { LegendPanel } from './LegendPanel.tsx'
import { hasUnsavedChanges, openText } from '../document.ts'
import { ComponentNode } from './ComponentNode.tsx'
import { ContainerNode } from './ContainerNode.tsx'
import { EdgeMarkers, DrawEdge } from './DrawEdge.tsx'
import { CanvasContextMenu } from './CanvasContextMenu.tsx'
import { GuideLayer } from './GuideLayer.tsx'
import { clearGuides, dropPositions, snapChanges, useGuides } from './guides.ts'
import { edgeId, edgeIndex, toFlowEdges, toFlowNodes, type DrawEdge as DrawEdgeType, type DrawNode } from './toFlow.ts'

const nodeTypes = { component: ComponentNode, container: ContainerNode }
const edgeTypes = { draw: DrawEdge }
const fitOptions = { padding: '8%' as const, maxZoom: 1.25 }

/** Fit options that frame the nodes of a presentation step (all of them when it has none). */
function focusFit(focusKey: string) {
  const ids = focusKey === '' ? [] : focusKey.split('\0')
  return { ...fitOptions, padding: '18%' as const, ...(ids.length ? { nodes: ids.map((id) => ({ id })) } : {}) }
}

export function Canvas({ readOnly = false, focus }: { readOnly?: boolean; focus?: string[] }) {
  const diagram = useEditor((s) => s.diagram)
  const locked = useEditor((s) => s.issues.length > 0) || readOnly
  const { screenToFlowPosition, fitView } = useReactFlow()
  const documentVersion = useEditor((s) => s.documentVersion)
  const fitRequest = useEditor((s) => s.fitRequest)
  const view = useEditor((s) => s.view)
  const tool = useUi((s) => s.tool)
  // A focused container brings along everything nested in it.
  const focusSet = focus ? withDescendants(diagram, focus) : undefined
  const focusKey = focus?.join('\0')
  useEffect(() => {
    if (documentVersion === 0 && fitRequest === 0) return
    // Wait two frames so React Flow has rendered and measured the new positions.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => void fitView({ ...fitOptions, duration: 200 }))
    })
    return () => cancelAnimationFrame(frame)
  }, [documentVersion, fitRequest, fitView])

  // Presenting: frame the elements in focus at each step.
  useEffect(() => {
    if (focusKey === undefined) return
    // Two frames, so the step's nodes are measured before framing them.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => void fitView({ ...focusFit(focusKey), duration: 450 }))
    })
    return () => cancelAnimationFrame(frame)
  }, [focusKey, fitView])

  // Local copy so dragging stays smooth; the model is updated when a drag ends.
  const [nodes, setNodes] = useState<DrawNode[]>(() => toFlowNodes(diagram, useEditor.getState().selection, view, focusSet))
  const [edges, setEdges] = useState<DrawEdgeType[]>(() => toFlowEdges(diagram, useEditor.getState().selection, view, focusSet))
  // Resync when the model or the view changes (code panel, inspector, undo), adjusting state during render.
  const selection = useEditor((s) => s.selection)
  const [synced, setSynced] = useState({ diagram, view, selection, focusKey })
  if (synced.diagram !== diagram || synced.view !== view || synced.focusKey !== focusKey) {
    setSynced({ diagram, view, selection, focusKey })
    setNodes(toFlowNodes(diagram, selection, view, focusSet))
    setEdges(toFlowEdges(diagram, selection, view, focusSet))
  } else if (synced.selection !== selection) {
    // Selection set from outside the canvas (select all, paste, palette): only flip the flags.
    setSynced({ diagram, view, selection, focusKey })
    const selectedNodes = new Set(selection.nodes)
    const selectedEdges = new Set(selection.edges.map(edgeId))
    setNodes((current) => current.map((n) => (selectedNodes.has(n.id) === Boolean(n.selected) ? n : { ...n, selected: selectedNodes.has(n.id) })))
    setEdges((current) => current.map((e) => (selectedEdges.has(e.id) === Boolean(e.selected) ? e : { ...e, selected: selectedEdges.has(e.id) })))
  }

  const flowStore = useReactFlowStoreApi<DrawNode, DrawEdgeType>()
  // Ctrl (Cmd on a Mac) held means free movement: no guides and no grid.
  useEffect(() => {
    if (readOnly) return
    const track = (event: KeyboardEvent | PointerEvent) => {
      const held = event.ctrlKey || event.metaKey
      if (held !== useGuides.getState().free) useGuides.setState({ free: held })
    }
    const release = () => useGuides.setState({ free: false })
    window.addEventListener('keydown', track)
    window.addEventListener('keyup', track)
    window.addEventListener('pointermove', track)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', track)
      window.removeEventListener('keyup', track)
      window.removeEventListener('pointermove', track)
      window.removeEventListener('blur', release)
    }
  }, [readOnly])

  const onNodesChange: OnNodesChange<DrawNode> = (changes) => {
    if (!readOnly) snapChanges(changes, flowStore)
    setNodes((current) => changes.applyTo(current))
  }
  const onEdgesChange: OnEdgesChange<DrawEdgeType> = (changes) => setEdges((current) => changes.applyTo(current))

  const onNodeDragStop: OnNodeDrag<DrawNode> = (_event, _node, dragged) => {
    clearGuides()
    useEditor.getState().moveNodes(dropPositions(dragged))
  }
  const onSelectionChange: OnSelectionChangeFunc<DrawNode, DrawEdgeType> = ({ nodes: n, edges: e }) => {
    useEditor.getState().select({ nodes: n.map((x) => x.id), edges: e.map((x) => edgeIndex(x.id)) })
  }
  const onConnect: OnConnect = ({ source, target }) => useEditor.getState().connect(source, target)
  const onReconnect: OnReconnect<DrawEdgeType> = (old, { source, target }) => useEditor.getState().reconnect(edgeIndex(old.id), source, target)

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
      void file.text().then((text) => openText(file.name, text))
      return
    }
    const type = event.dataTransfer.getData(COMPONENT_MIME)
    if (!type) return
    event.preventDefault()
    const at = screenToFlowPosition({ x: event.clientX, y: event.clientY })
    // The pointer holds the component by its center.
    useEditor.getState().addComponent(type, at)
  }

  return (
    <div className="canvas-host" data-diagram-theme={colorTheme(diagram.theme)} data-glow={diagram.theme === 'neon' || undefined} onDragOver={readOnly ? undefined : onDragOver} onDrop={readOnly ? undefined : onDrop}>
      <EdgeMarkers />
      {diagram.nodes.length === 0 && !readOnly && (
        <div className="canvas-empty">
          <strong>Diagrama vacío</strong>
          <span>Arrastra un componente desde la biblioteca, escribe YAML en el panel de código o suelta aquí un archivo .draw.yml o .drawio.</span>
          <button type="button" className="button secondary" onClick={() => useUi.setState({ templatesOpen: true })}>
            Empezar desde una plantilla
          </button>
        </div>
      )}
      <CanvasContextMenu disabled={readOnly}>
        <ReactFlow<DrawNode, DrawEdgeType>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStop={onNodeDragStop}
          onSelectionChange={onSelectionChange}
          onConnect={onConnect}
          onNodeDoubleClick={(_event, node) => !locked && useUi.setState({ editingNode: node.id })}
          zoomOnDoubleClick={false}
          onReconnect={onReconnect}
          edgesReconnectable={!locked}
          connectionLineType={ConnectionLineType.SmoothStep}
          // Any of the four points of a node can start or end an edge.
          connectionMode={ConnectionMode.Loose}
          // Deleting goes through the editor shortcuts so the model stays the source of truth.
          deleteKeyCode={null}
          // The order of `nodes` decides what draws on top, also while a node is selected.
          elevateNodesOnSelect={false}
          nodesDraggable={!locked}
          nodesConnectable={!locked}
          elementsSelectable={!readOnly}
          // Select tool: drag draws a selection box and the wheel or a middle drag pans.
          // The right button is left to the context menu: React Flow cancels it on the pane otherwise.
          selectionOnDrag={!readOnly && tool === 'select'}
          panOnDrag={readOnly || tool === 'pan' ? true : [1]}
          panOnScroll={!readOnly && tool === 'select'}
          fitView
          fitViewOptions={focusKey === undefined ? fitOptions : focusFit(focusKey)}
          minZoom={0.2}
          maxZoom={4}
          attributionPosition="top-left"
        >
          <Background variant={BackgroundVariant.Dots} gap={24} size={1.6} color="var(--grid-dot)" />
          <GuideLayer />
        </ReactFlow>
      </CanvasContextMenu>
      <LegendPanel />
      <CanvasToolbar readOnly={readOnly} />
    </div>
  )
}
