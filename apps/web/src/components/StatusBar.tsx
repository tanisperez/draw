import type { ReactNode } from 'react'
import { useViewport } from '@xyflow/react'
import { VIEWS, useEditor, type ViewId } from '../store.ts'
import { setCodeOpen, useUi } from '../ui.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

export function StatusBar({ extra, showCode = false }: { extra?: ReactNode; showCode?: boolean }) {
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
      {showCode && <CodeToggle />}
      <span className="statusbar-detail">Cuadrícula 8 px</span>
      <span className="statusbar-detail">{Math.round(zoom * 100)} %</span>
      <span className="statusbar-divider statusbar-detail" />
      <a className="statusbar-version statusbar-detail" href="https://github.com/tanisperez/draw/releases" title="Notas de la versión" target="_blank" rel="noreferrer">
        v{__APP_VERSION__}
      </a>
    </footer>
  )
}

/** Shows or hides the YAML code panel. Turns red when the code has errors. */
function CodeToggle() {
  const open = useUi((s) => s.codeOpen)
  const errors = useEditor((s) => s.issues.length > 0)
  return (
    <button
      type="button"
      className={`code-toggle ${open ? 'is-active' : ''} ${errors ? 'has-errors' : ''}`}
      aria-pressed={open}
      title={`${open ? 'Ocultar' : 'Mostrar'} el código YAML (Alt+Y)`}
      onClick={() => setCodeOpen(!open)}
    >
      <Icon d={icons.code} size={14} />
      Código
    </button>
  )
}
