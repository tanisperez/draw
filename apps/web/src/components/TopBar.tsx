import { useEditor } from '../store.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

export function TopBar() {
  const title = useEditor((s) => s.diagram.title ?? 'sin-titulo')
  const canUndo = useEditor((s) => s.past.length > 0)
  const canRedo = useEditor((s) => s.future.length > 0)
  return (
    <header className="topbar">
      <div className="topbar-doc">
        <svg className="logo" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
          <rect width="24" height="24" rx="7" />
          <path d="M6.5 6.5h11v11h-11z M12 6.5v6 M12 12.5h5.5" />
        </svg>
        <span className="brand">Pianta</span>
        <span className="divider" />
        <Icon d={icons.file} size={15} />
        <span className="doc-name">{title}</span>
        <span className="doc-ext">.pianta.yaml</span>
        <span className="badge">
          <span className="dot" />
          Solo en este equipo
        </span>
      </div>
      <div className="topbar-history">
        <button type="button" className="icon-button" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!canUndo} onClick={() => useEditor.getState().undo()}>
          <Icon d={icons.undo} />
        </button>
        <button type="button" className="icon-button" aria-label="Rehacer" title="Rehacer (Ctrl+Mayús+Z)" disabled={!canRedo} onClick={() => useEditor.getState().redo()}>
          <Icon d={icons.redo} />
        </button>
      </div>
      <div className="topbar-actions">
        <button type="button" className="button ghost" disabled>
          Presentar
        </button>
        <button type="button" className="button secondary" disabled>
          Compartir
        </button>
        <button type="button" className="button primary" disabled>
          Exportar
        </button>
      </div>
    </header>
  )
}
