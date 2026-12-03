import { create } from 'zustand'
import type { InternalNode, NodeChangeset, ReactFlowStoreApi } from '@xyflow/react'
import { snapToGuides, type Box, type Guide, type GuideLine } from '@draw/core'
import type { DrawEdge, DrawNode } from './toFlow.ts'

/** Distance in screen pixels at which a line snaps to a guide, whatever the zoom. */
const THRESHOLD_PX = 6
/** The canvas grid. React Flow's own snapping is off, so a guide can win over it. */
const GRID = 8

interface GuideState {
  guides: Guide[]
  /** Ctrl (or Cmd) held: no guides and no grid, the node moves pixel by pixel. */
  free: boolean
  /** Position shown next to a node moved freely, in screen coordinates. */
  label: { x: number; y: number; text: string } | null
  /** True while the last resize change landed on a guide, so its end keeps that size. */
  snapped: boolean
}

/** Alignment guides from the "Guias-alineacion" board, kept apart from the document state. */
export const useGuides = create<GuideState>()(() => ({ guides: [], free: false, label: null, snapped: false }))

/*
 * React Flow reports the end of a drag or a resize with its own raw values, which
 * know nothing of the guides or the grid. The last correction is kept here so the
 * drop lands where the user saw the node.
 */
let lastDrag: { ids: Set<string>; dx: number; dy: number } | null = null
let lastResize: { id: string; x?: number; y?: number; w: number; h: number } | null = null

/** Positions to store when a drag ends: React Flow's, plus the last guide or grid correction. */
export function dropPositions(dragged: { id: string; position: { x: number; y: number } }[]): { id: string; x: number; y: number }[] {
  const shift = lastDrag
  lastDrag = null
  return dragged.map(({ id, position }) => {
    const moved = shift?.ids.has(id)
    return { id, x: position.x + (moved ? shift!.dx : 0), y: position.y + (moved ? shift!.dy : 0) }
  })
}

/** The box a resize ended on, as the guides left it, or null when it did not touch them. */
export function takeResize(id: string): { x?: number; y?: number; w: number; h: number } | null {
  const result = lastResize?.id === id ? lastResize : null
  lastResize = null
  return result
}

export function clearGuides(): void {
  useGuides.setState({ guides: [], label: null, snapped: false })
}

type Api = ReactFlowStoreApi<DrawNode, DrawEdge>
type Internal = InternalNode<DrawNode>

function boxOf(node: Internal): Box {
  const { x, y } = node.internals.positionAbsolute
  return { x, y, w: node.measured.width ?? node.width ?? 0, h: node.measured.height ?? node.height ?? 0 }
}

/** Where a node's parent sits, so a position relative to it can become absolute. */
function parentOrigin(lookup: Map<string, Internal>, node: Internal) {
  const parent = node.parentId ? lookup.get(node.parentId) : undefined
  return parent ? parent.internals.positionAbsolute : { x: 0, y: 0 }
}

/** Boxes a moving selection can line up with: visible on screen, not moving, not inside what moves. */
function candidates(api: Api, moving: Set<string>): Box[] {
  const lookup = api.nodesStore.getState().nodeLookup
  const { transform, width, height } = api.viewportStore.getState()
  const [tx, ty, zoom] = transform
  const view = { x: -tx / zoom, y: -ty / zoom, w: width / zoom, h: height / zoom }
  const insideMoving = (node: Internal): boolean => {
    for (let id = node.parentId; id; id = lookup.get(id)?.parentId) if (moving.has(id)) return true
    return false
  }
  const boxes: Box[] = []
  for (const node of lookup.values()) {
    if (moving.has(node.id) || node.hidden || insideMoving(node)) continue
    const box = boxOf(node)
    if (box.x > view.x + view.w || box.x + box.w < view.x || box.y > view.y + view.h || box.y + box.h < view.y) continue
    boxes.push(box)
  }
  return boxes
}

/**
 * Adjusts the position and size changes of a drag or a resize in place, so the
 * moving edges land on the guides of nearby components, and publishes the
 * guides to draw. With Ctrl held it only shows where the node is.
 */
export function snapChanges(changes: NodeChangeset<DrawNode>, api: Api): void {
  const lookup = api.nodesStore.getState().nodeLookup
  const zoom = api.viewportStore.getState().transform[2]
  const positions = changes.getByType('position').filter((c) => c.position)
  const resizes = changes.getByType('dimensions').filter((c) => c.resizing && c.dimensions)
  const dragging = positions.filter((c) => c.dragging)
  const { free } = useGuides.getState()

  if (resizes.length === 1) {
    const change = resizes[0]
    const node = lookup.get(change.id)
    if (!node || !change.dimensions) return
    const position = positions.find((c) => c.id === change.id)
    if (free) {
      lastResize = null
      return useGuides.setState({ guides: [], snapped: false })
    }
    // A handle on the left or top moves that edge (and the position); otherwise the right or bottom one moves.
    const current = node.internals.positionAbsolute
    const origin = parentOrigin(lookup, node)
    const at = position?.position ? { x: origin.x + position.position.x, y: origin.y + position.position.y } : current
    const box = { x: at.x, y: at.y, w: change.dimensions.width, h: change.dimensions.height }
    const movesX: GuideLine = Math.abs(at.x - current.x) > 0.01 ? 'start' : 'end'
    const movesY: GuideLine = Math.abs(at.y - current.y) > 0.01 ? 'start' : 'end'
    const widthChanged = Math.abs(box.w - (node.measured.width ?? box.w)) > 0.01
    const heightChanged = Math.abs(box.h - (node.measured.height ?? box.h)) > 0.01
    const snap = snapToGuides(box, candidates(api, new Set([change.id])), THRESHOLD_PX / zoom, {
      x: widthChanged ? [movesX] : [],
      y: heightChanged ? [movesY] : [],
    })
    if (snap.dx) {
      if (movesX === 'start' && position?.position) {
        position.position = { ...position.position, x: position.position.x + snap.dx }
        change.dimensions = { ...change.dimensions, width: change.dimensions.width - snap.dx }
      } else change.dimensions = { ...change.dimensions, width: change.dimensions.width + snap.dx }
    }
    if (snap.dy) {
      if (movesY === 'start' && position?.position) {
        position.position = { ...position.position, y: position.position.y + snap.dy }
        change.dimensions = { ...change.dimensions, height: change.dimensions.height - snap.dy }
      } else change.dimensions = { ...change.dimensions, height: change.dimensions.height + snap.dy }
    }
    lastResize = { id: change.id, x: position?.position?.x, y: position?.position?.y, w: change.dimensions.width, h: change.dimensions.height }
    useGuides.setState({ guides: snap.guides, snapped: snap.guides.length > 0 })
    return
  }

  // The drop: React Flow's raw final positions get the same correction as the last move.
  if (lastDrag) {
    for (const c of positions) if (!c.dragging && c.position && lastDrag.ids.has(c.id)) c.position = { x: c.position.x + lastDrag.dx, y: c.position.y + lastDrag.dy }
  }

  if (dragging.length === 0) return
  const ids = new Set(dragging.map((c) => c.id))
  // Nodes whose container moves too follow it; the selection is lined up by its outer box.
  const leaders = dragging.filter((c) => {
    const node = lookup.get(c.id)
    return node && !(node.parentId && ids.has(node.parentId))
  })
  const boxes = leaders.flatMap((c) => {
    const node = lookup.get(c.id)
    if (!node || !c.position) return []
    const origin = parentOrigin(lookup, node)
    return [{ ...boxOf(node), x: origin.x + c.position.x, y: origin.y + c.position.y }]
  })
  if (boxes.length === 0) return
  const left = Math.min(...boxes.map((b) => b.x))
  const top = Math.min(...boxes.map((b) => b.y))
  const outer = { x: left, y: top, w: Math.max(...boxes.map((b) => b.x + b.w)) - left, h: Math.max(...boxes.map((b) => b.y + b.h)) - top }

  if (free) {
    lastDrag = { ids: new Set(leaders.map((c) => c.id)), dx: 0, dy: 0 }
    // Free movement: show the first node's position, as the YAML stores it, under the selection.
    const first = leaders[0].position!
    const [tx, ty] = api.viewportStore.getState().transform
    useGuides.setState({
      guides: [],
      label: { x: outer.x * zoom + tx, y: (outer.y + outer.h) * zoom + ty + 10, text: `x ${Math.round(first.x)} · y ${Math.round(first.y)}` },
    })
    return
  }
  const snap = snapToGuides(outer, candidates(api, ids), THRESHOLD_PX / zoom)
  // On an axis without a guide, the first node lands on the grid and the rest keep their offsets.
  const first = leaders[0].position!
  const onGuide = (axis: 'x' | 'y') => snap.guides.some((g) => g.axis === axis)
  const dx = onGuide('x') ? snap.dx : Math.round(first.x / GRID) * GRID - first.x
  const dy = onGuide('y') ? snap.dy : Math.round(first.y / GRID) * GRID - first.y
  lastDrag = { ids: new Set(leaders.map((c) => c.id)), dx, dy }
  if (dx || dy) {
    // Only the leaders: a node inside a moving container already follows it.
    for (const c of leaders) if (c.position) c.position = { x: c.position.x + dx, y: c.position.y + dy }
  }
  useGuides.setState({ guides: snap.guides, label: null })
}
