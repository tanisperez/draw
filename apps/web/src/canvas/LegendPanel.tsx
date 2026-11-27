import { FONT_MONO, FONT_SANS, cssPaint, legendEntries, legendMarkup, legendSize } from '@pianta/core'
import { useEditor } from '../store.ts'

/** The automatic legend, pinned to a corner of the canvas with the same markup as the exports. */
export function LegendPanel() {
  const diagram = useEditor((s) => s.diagram)
  if (!diagram.legend) return null
  const entries = legendEntries(diagram)
  if (entries.length === 0) return null
  const { w, h } = legendSize(entries)
  return (
    <svg
      className={`canvas-legend legend-${diagram.legend}`}
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`Leyenda: ${entries.map((e) => `${e.label} ${e.count}`).join(', ')}`}
      dangerouslySetInnerHTML={{ __html: legendMarkup(entries, cssPaint, { sans: FONT_SANS, mono: FONT_MONO }) }}
    />
  )
}
