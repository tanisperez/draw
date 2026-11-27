import { useEditor } from '../store.ts'
import { issueMessage } from '../issues.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'
import { YamlEditor } from './YamlEditor.tsx'

/**
 * YAML source of the diagram. Edits here update the canvas and canvas edits
 * rewrite this text.
 */
export function CodePanel() {
  const issues = useEditor((s) => s.issues)
  const diagram = useEditor((s) => s.diagram)
  const title = diagram.title ?? 'sin-titulo'

  return (
    <section className="codepanel" aria-label="Código">
      <header className="codepanel-head">
        <Icon d={icons.code} size={14} />
        <span className="codepanel-file">{title}.draw.yaml</span>
        <span className="chip">YAML</span>
        {issues.length === 0 ? (
          <span className="status ok">
            Válido · {diagram.nodes.length} nodos · {diagram.edges.length} conexiones
          </span>
        ) : (
          <span className="status error" role="status">
            {issues[0].line ? `Línea ${issues[0].line}: ` : ''}
            {issueMessage(issues[0])}
          </span>
        )}
      </header>
      <YamlEditor />
    </section>
  )
}
