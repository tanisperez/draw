import type { ReactNode } from 'react'
import { useViewport } from '@xyflow/react'
import { VIEWS, useEditor, type ViewId } from '../store.ts'

export function StatusBar({ extra }: { extra?: ReactNode }) {
  const { zoom } = useViewport()
  const view = useEditor((s) => s.view)
  return (
    <footer className="statusbar">
      <span className="segmented" role="group" aria-label="Vista">
        {(Object.keys(VIEWS) as ViewId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={id === view ? 'is-active' : undefined}
            aria-pressed={id === view}
            onClick={() => useEditor.getState().setView(id)}
          >
            {id !== 'all' && <span className={`view-dot view-${id}`} />}
            {VIEWS[id].label}
          </button>
        ))}
      </span>
      <span className="statusbar-spacer" />
      {extra}
      <span className="statusbar-detail">Cuadrícula 8 px</span>
      <span className="statusbar-detail">{Math.round(zoom * 100)} %</span>
    </footer>
  )
}
