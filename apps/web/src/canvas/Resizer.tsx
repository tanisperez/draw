import { NodeResizer } from '@xyflow/react'
import { useEditor } from '../store.ts'

const snap = (v: number) => Math.max(8, Math.round(v / 8) * 8)

/** Resize handles for the selected node; the final box lands on the 8 px grid. */
export function Resizer({ id, visible, minWidth = 96, minHeight = 40 }: { id: string; visible: boolean; minWidth?: number; minHeight?: number }) {
  return (
    <NodeResizer
      isVisible={visible}
      minWidth={minWidth}
      minHeight={minHeight}
      handleClassName="pianta-resize-handle"
      lineClassName="pianta-resize-line"
      onResizeEnd={(_event, box) =>
        useEditor.getState().updateNode(id, { x: Math.round(box.x / 8) * 8, y: Math.round(box.y / 8) * 8, w: snap(box.width), h: snap(box.height) })
      }
    />
  )
}
