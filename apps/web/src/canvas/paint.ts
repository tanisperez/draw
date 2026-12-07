import { THEMES, cssPaint, type Paint } from '@draw/core'
import { useEditor } from '../store.ts'

const glowPaint: Paint = { ...cssPaint, glow: true }

/** Paint for the canvas: the theme CSS variables, with the glow when the diagram's theme has it. */
export function useCanvasPaint(): Paint {
  return useEditor((s) => (s.diagram.theme && THEMES[s.diagram.theme].paint.glow ? glowPaint : cssPaint))
}
