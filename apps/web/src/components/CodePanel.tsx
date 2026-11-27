import { useEditor } from '../store.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

/**
 * YAML source of the diagram. Edits here update the canvas and canvas edits
 * rewrite this text. A plain textarea for now; CodeMirror 6 replaces it later.
 */
export function CodePanel() {
  const source = useEditor((s) => s.source)
  const issues = useEditor((s) => s.issues)
  const diagram = useEditor((s) => s.diagram)
  const setSource = useEditor((s) => s.setSource)
  const title = diagram.title ?? 'sin-titulo'

  return (
    <section className="codepanel" aria-label="Código">
      <header className="codepanel-head">
        <Icon d={icons.code} size={14} />
        <span className="codepanel-file">{title}.pianta.yaml</span>
        <span className="chip">YAML</span>
        {issues.length === 0 ? (
          <span className="status ok">
            Válido · {diagram.nodes.length} nodos · {diagram.edges.length} conexiones
          </span>
        ) : (
          <span className="status error" role="status">
            {issues[0].line ? `Línea ${issues[0].line}: ` : ''}
            {issues[0].message}
          </span>
        )}
      </header>
      <textarea
        className="codepanel-editor"
        value={source}
        onChange={(e) => setSource(e.target.value)}
        spellCheck={false}
        aria-label="Código YAML del diagrama"
      />
    </section>
  )
}
