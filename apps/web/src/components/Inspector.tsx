import { useEditor } from '../store.ts'
import { componentInfo } from '../canvas/catalog.ts'

export function Inspector() {
  const node = useEditor((s) => s.diagram.nodes.find((n) => n.id === s.selectedId))
  const updateNode = useEditor((s) => s.updateNode)
  // Editing is paused while the YAML has errors, so the text being typed is never overwritten.
  const locked = useEditor((s) => s.issues.length > 0)

  return (
    <aside className="panel inspector" aria-label="Propiedades">
      <div className="tabs" role="tablist">
        <span className="tab is-active" role="tab" aria-selected="true">
          Propiedades
        </span>
        <span className="tab" role="tab" aria-selected="false">
          Capas
        </span>
      </div>
      {node ? (
        <div className="inspector-body">
          <div className="inspector-head">
            <strong>{node.label ?? node.id}</strong>
            <code>{node.type}</code>
          </div>
          <label className="field">
            <span>Etiqueta</span>
            <input disabled={locked} value={node.label ?? ''} onChange={(e) => updateNode(node.id, { label: e.target.value || undefined })} />
          </label>
          <label className="field">
            <span>Subtítulo</span>
            <input disabled={locked} value={node.sub ?? ''} onChange={(e) => updateNode(node.id, { sub: e.target.value || undefined })} />
          </label>
          <div className="field-row">
            <Readout label="X" value={node.x ?? 0} />
            <Readout label="Y" value={node.y ?? 0} />
          </div>
          <div className="field-row">
            <Readout label="Ancho" value={node.w ?? (componentInfo(node.type).container ? 480 : 192)} />
            <Readout label="Alto" value={node.h ?? (componentInfo(node.type).container ? 340 : 64)} />
          </div>
          {node.in && (
            <p className="field-note">
              Dentro de <code>{node.in}</code>
            </p>
          )}
        </div>
      ) : (
        <p className="empty">Selecciona un elemento del lienzo para ver sus propiedades.</p>
      )}
    </aside>
  )
}

function Readout({ label, value }: { label: string; value: number }) {
  return (
    <div className="readout">
      <span>{label}</span>
      <output>
        {value} <small>px</small>
      </output>
    </div>
  )
}
