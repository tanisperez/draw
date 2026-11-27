import { useState } from 'react'
import { componentInfo, type CommentThread } from '@draw/core'
import { useEditor } from '../store.ts'
import { setAuthor, useUi } from '../ui.ts'

const NO_THREADS: CommentThread[] = []
const dateFormat = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function when(at: string): string {
  const date = new Date(at)
  return Number.isNaN(date.getTime()) ? at : dateFormat.format(date)
}

/**
 * Comment threads on elements, from the "Leyenda, comentarios y atajos" board.
 * They are stored in the file, so they travel with the diagram.
 */
export function CommentsPanel() {
  const threads = useEditor((s) => s.diagram.comments) ?? NO_THREADS
  const nodes = useEditor((s) => s.diagram.nodes)
  const selected = useEditor((s) => (s.selection.nodes.length === 1 ? s.selection.nodes[0] : undefined))
  const author = useUi((s) => s.author)
  const [showResolved, setShowResolved] = useState(false)
  const [draft, setDraft] = useState('')

  const nameOf = (id: string) => {
    const node = nodes.find((n) => n.id === id)
    return node ? (node.label ?? componentInfo(node.type).name) : id
  }
  // Threads of the selected element first, then the rest.
  const visible = threads
    .filter((t) => showResolved || !t.resolved)
    .sort((a, b) => Number(b.on === selected) - Number(a.on === selected))
  const resolvedCount = threads.filter((t) => t.resolved).length

  const start = () => {
    if (!selected || !draft.trim() || !author.trim()) return
    useEditor.getState().addComment(selected, author.trim(), draft.trim())
    setDraft('')
  }

  return (
    <div className="inspector-body comments">
      <label className="field">
        <span>Tu nombre</span>
        <input value={author} placeholder="Para firmar los comentarios" onChange={(e) => setAuthor(e.target.value)} />
      </label>

      {selected ? (
        <div className="comment-new">
          <span className="field-note">
            Nuevo comentario en <strong>{nameOf(selected)}</strong>
          </span>
          <textarea rows={2} value={draft} placeholder="Escribe un comentario" aria-label="Nuevo comentario" onChange={(e) => setDraft(e.target.value)} />
          <button type="button" className="button primary" disabled={!draft.trim() || !author.trim()} onClick={start}>
            Comentar
          </button>
        </div>
      ) : (
        <p className="field-note">Selecciona un elemento para comentarlo.</p>
      )}

      {visible.length === 0 && <p className="field-note">{threads.length === 0 ? 'Aún no hay comentarios.' : 'No hay comentarios abiertos.'}</p>}
      {visible.map((thread) => (
        <Thread key={thread.id} thread={thread} target={nameOf(thread.on)} highlighted={thread.on === selected} />
      ))}
      {resolvedCount > 0 && (
        <button type="button" className="link-button" onClick={() => setShowResolved(!showResolved)}>
          {showResolved ? 'Ocultar resueltos' : `Ver ${resolvedCount} ${resolvedCount === 1 ? 'resuelto' : 'resueltos'}`}
        </button>
      )}
    </div>
  )
}

function Thread({ thread, target, highlighted }: { thread: CommentThread; target: string; highlighted: boolean }) {
  const author = useUi((s) => s.author)
  const [reply, setReply] = useState('')
  const editor = useEditor.getState
  const send = () => {
    if (!reply.trim() || !author.trim()) return
    editor().reply(thread.id, author.trim(), reply.trim())
    setReply('')
  }
  return (
    <article className={`thread ${highlighted ? 'is-highlighted' : ''} ${thread.resolved ? 'is-resolved' : ''}`}>
      <button type="button" className="thread-target" onClick={() => editor().select({ nodes: [thread.on], edges: [] })}>
        {target}
        <span className="count">{thread.messages.length}</span>
      </button>
      {thread.messages.map((m, i) => (
        <div key={i} className="message">
          <span className="message-head">
            <strong>{m.author}</strong>
            <time dateTime={m.at}>{when(m.at)}</time>
          </span>
          <p>{m.text}</p>
        </div>
      ))}
      {!thread.resolved && (
        <textarea rows={1} value={reply} placeholder="Responder" aria-label={`Responder en ${target}`} onChange={(e) => setReply(e.target.value)} />
      )}
      <span className="thread-actions">
        {!thread.resolved && (
          <button type="button" className="button secondary" disabled={!reply.trim() || !author.trim()} onClick={send}>
            Responder
          </button>
        )}
        <button type="button" className="button ghost" onClick={() => editor().setResolved(thread.id, !thread.resolved)}>
          {thread.resolved ? 'Reabrir' : 'Resolver'}
        </button>
        <button type="button" className="link-button thread-delete" onClick={() => editor().deleteThread(thread.id)}>
          Borrar
        </button>
      </span>
    </article>
  )
}
