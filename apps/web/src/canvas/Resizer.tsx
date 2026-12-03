import { NodeResizer } from '@xyflow/react'
import { useEditor } from '../store.ts'
import { clearGuides, takeResize, useGuides } from './guides.ts'

const snap = (v: number) => Math.max(8, Math.round(v / 8) * 8)

/**
 * Resize handles for the selected node. The final box lands on the 8 px grid,
 * unless it ended on an alignment guide or Ctrl was held, which keep it exact.
 */
export function Resizer({ id, visible, minWidth = 96, minHeight = 40 }: { id: string; visible: boolean; minWidth?: number; minHeight?: number }) {
  return (
    <NodeResizer
      isVisible={visible}
      minWidth={minWidth}
      minHeight={minHeight}
      handleClassName="draw-resize-handle"
      lineClassName="draw-resize-line"
      onResizeEnd={(_event, raw) => {
        const { free, snapped } = useGuides.getState()
        // React Flow's final box ignores the guides; use the one the guides left.
        const guided = takeResize(id)
        const box = guided ? { x: guided.x ?? raw.x, y: guided.y ?? raw.y, width: guided.w, height: guided.h } : raw
        clearGuides()
        const exact = free || snapped
        const grid = (v: number) => (exact ? Math.round(v) : Math.round(v / 8) * 8)
        const size = (v: number) => (exact ? Math.round(v) : snap(v))
        useEditor.getState().updateNode(id, { x: grid(box.x), y: grid(box.y), w: size(box.width), h: size(box.height) })
      }}
    />
  )
}
