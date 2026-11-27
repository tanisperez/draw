import { useEditor } from '../store.ts'
import { useUi } from '../ui.ts'

/** Open comment count on a node; opens its threads in the inspector. */
export function CommentBadge({ id }: { id: string }) {
  const open = useEditor((s) => s.diagram.comments?.filter((c) => c.on === id && !c.resolved).length ?? 0)
  if (open === 0) return null
  return (
    <button
      type="button"
      className="comment-badge nodrag"
      aria-label={`${open} ${open === 1 ? 'comentario abierto' : 'comentarios abiertos'}`}
      title={`${open} ${open === 1 ? 'comentario' : 'comentarios'}`}
      onClick={(event) => {
        event.stopPropagation()
        useEditor.getState().select({ nodes: [id], edges: [] })
        useUi.setState({ inspectorTab: 'comments', inspectorOpen: true })
      }}
    >
      {open}
    </button>
  )
}
