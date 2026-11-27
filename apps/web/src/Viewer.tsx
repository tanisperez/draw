import { ReactFlowProvider } from '@xyflow/react'
import { Canvas } from './canvas/Canvas.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { useEditor } from './store.ts'
import { useUi } from './ui.ts'
import { openSource, startAutosave } from './document.ts'

/** Read-only page for a share link: the diagram, its views and a way into the editor. */
export function Viewer() {
  const title = useEditor((s) => s.diagram.title ?? 'Diagrama')

  const openInEditor = () => {
    if (!window.confirm('El diagrama compartido sustituirá el borrador que tengas en este navegador. ¿Continuar?')) return
    openSource(useEditor.getState().source, null)
    history.replaceState(null, '', location.pathname)
    startAutosave()
    useUi.setState({ viewer: false })
  }

  return (
    <ReactFlowProvider>
      <div className="viewer">
        <header className="topbar">
          <div className="topbar-doc">
            <svg className="logo" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
              <rect width="24" height="24" rx="7" />
              <path d="M6.5 6.5h11v11h-11z M12 6.5v6 M12 12.5h5.5" />
            </svg>
            <span className="brand">Pianta</span>
            <span className="divider" />
            <span className="viewer-title">{title}</span>
            <span className="badge tone-neutral">
              <span className="dot" />
              Solo lectura
            </span>
          </div>
          <div className="topbar-actions">
            <button type="button" className="button ghost" onClick={() => useUi.setState({ presenting: 0 })}>
              Presentar
            </button>
            <button type="button" className="button primary" onClick={openInEditor}>
              Abrir en Pianta
            </button>
          </div>
        </header>
        <main className="editor-canvas" aria-label="Diagrama">
          <Canvas readOnly />
        </main>
        <StatusBar
          extra={
            <a className="made-with" href="/" target="_blank" rel="noreferrer">
              Hecho con Pianta
            </a>
          }
        />
      </div>
    </ReactFlowProvider>
  )
}
