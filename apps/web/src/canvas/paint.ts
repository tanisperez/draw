import { cssPaint, type Paint } from '@draw/core'
import { useEditor } from '../store.ts'

const glowPaint: Paint = { ...cssPaint, glow: true }

/** Paint for the canvas: the theme CSS variables, with the glow everywhere when the diagram is Neón. */
export function useCanvasPaint(): Paint {
  return useEditor((s) => (s.diagram.theme === 'neon' ? glowPaint : cssPaint))
}
