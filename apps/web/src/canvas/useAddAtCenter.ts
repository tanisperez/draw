import { useReactFlow } from '@xyflow/react'
import { useEditor } from '../store.ts'

/** Adds a component at the center of the visible canvas. */
export function useAddAtCenter() {
  const { screenToFlowPosition } = useReactFlow()
  return (type: string) => {
    const pane = document.querySelector('.editor-canvas')?.getBoundingClientRect()
    if (!pane) return
    useEditor.getState().addComponent(type, screenToFlowPosition({ x: pane.left + pane.width / 2, y: pane.top + pane.height / 2 }))
  }
}
