import { useViewportStore } from '@xyflow/react'
import { useGuides } from './guides.ts'

/** Draws the alignment guides and the free-move position over the canvas, in screen pixels. */
export function GuideLayer() {
  const guides = useGuides((s) => s.guides)
  const label = useGuides((s) => s.label)
  const [tx, ty, zoom] = useViewportStore((s) => s.transform)
  if (guides.length === 0 && !label) return null
  return (
    <div className="guide-layer" aria-hidden="true">
      <svg>
        {guides.map((g) => {
          const at = g.axis === 'x' ? g.at * zoom + tx : g.at * zoom + ty
          const from = g.axis === 'x' ? g.from * zoom + ty : g.from * zoom + tx
          const to = g.axis === 'x' ? g.to * zoom + ty : g.to * zoom + tx
          // Half-pixel offset keeps a 1px line crisp.
          const p = Math.round(at) + 0.5
          return g.axis === 'x' ? (
            <line key="x" className={g.center ? 'guide is-center' : 'guide'} x1={p} x2={p} y1={from} y2={to} />
          ) : (
            <line key="y" className={g.center ? 'guide is-center' : 'guide'} x1={from} x2={to} y1={p} y2={p} />
          )
        })}
      </svg>
      {label && (
        <span className="guide-label" style={{ left: label.x, top: label.y }}>
          {label.text}
        </span>
      )}
    </div>
  )
}
