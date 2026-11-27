import { useEffect, useMemo, useState } from 'react'
import { Dialog } from 'radix-ui'
import { cssPaint, describeDiff, diffDiagrams, parseDiagram, renderSvg, type Diagram } from '@pianta/core'
import { listVersions, type Version } from '../history.ts'
import { useEditor } from '../store.ts'
import { useUi } from '../ui.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

/** Version history from the "Archivo, exportación y versiones" board. */
export function HistoryDialog() {
  const open = useUi((s) => s.historyOpen)
  return (
    <Dialog.Root open={open} onOpenChange={(value) => useUi.setState({ historyOpen: value })}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim" />
        <Dialog.Content className="dialog history-dialog" aria-describedby={undefined}>
          {open && <HistoryBody />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const dayFormat = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' })
const timeFormat = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' })

function when(at: number): string {
  const date = new Date(at)
  const today = new Date()
  const yesterday = new Date(today.getTime() - 86_400_000)
  const day = date.toDateString() === today.toDateString() ? 'Hoy' : date.toDateString() === yesterday.toDateString() ? 'Ayer' : dayFormat.format(date)
  return `${day} · ${timeFormat.format(date)}`
}

interface Entry {
  version: Version
  diagram: Diagram
  summary: string
  added: number
  removed: number
}

function HistoryBody() {
  const [versions, setVersions] = useState<Version[] | null>(null)
  const [selected, setSelected] = useState(0)
  useEffect(() => {
    void listVersions().then(setVersions)
  }, [])

  // Newest first, each described against the version before it.
  const entries = useMemo<Entry[]>(() => {
    if (!versions) return []
    const parsed = versions.map((v) => ({ version: v, result: parseDiagram(v.source) }))
    const out: Entry[] = []
    parsed.forEach(({ version, result }, i) => {
      if (!result.ok) return
      const prev = i > 0 ? parsed[i - 1].result : undefined
      const diff = prev?.ok ? diffDiagrams(prev.diagram, result.diagram) : undefined
      out.push({
        version,
        diagram: result.diagram,
        summary: diff ? describeDiff(diff) : 'Primera versión guardada',
        added: diff ? diff.added.length + diff.addedEdges : 0,
        removed: diff ? diff.removed.length + diff.removedEdges : 0,
      })
    })
    return out.reverse()
  }, [versions])

  const current = entries[Math.min(selected, entries.length - 1)]
  const restore = () => {
    if (!current) return
    // Restoring is one more edit: it can be undone and becomes a new version.
    useEditor.getState().setSource(current.version.source)
    useUi.setState({ historyOpen: false })
  }

  return (
    <>
      <header className="dialog-header">
        <Dialog.Title className="dialog-title">Historial de versiones</Dialog.Title>
        <Dialog.Close className="icon-button" aria-label="Cerrar">
          <Icon d={icons.close} />
        </Dialog.Close>
      </header>
      <div className="history-body">
        <ul className="history-list" role="listbox" aria-label="Versiones">
          {versions && entries.length === 0 && <li className="empty">Aún no hay versiones guardadas.</li>}
          {entries.map((entry, i) => (
            <li key={entry.version.at}>
              <button type="button" role="option" aria-selected={i === selected} className={i === selected ? 'history-item is-active' : 'history-item'} onClick={() => setSelected(i)}>
                <span className="history-when">{when(entry.version.at)}</span>
                <span className="history-summary">{entry.summary}</span>
                <span className="history-meta">
                  {entry.version.title}
                  {entry.added > 0 && <span className="history-added">+{entry.added}</span>}
                  {entry.removed > 0 && <span className="history-removed">−{entry.removed}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="history-preview">
          {current && (
            <span
              className="template-thumb"
              aria-label={`Vista previa de ${current.version.title}`}
              role="img"
              dangerouslySetInnerHTML={{ __html: renderSvg(current.diagram, { paint: cssPaint, padding: 16, animations: false, background: false }) }}
            />
          )}
          <p className="field-note">
            Se guardan los últimos 30 autoguardados en este navegador. Restaurar crea una versión nueva y no borra nada.
          </p>
        </div>
      </div>
      <footer className="dialog-footer">
        <button type="button" className="button primary" disabled={!current || selected === 0} onClick={restore}>
          Restaurar esta versión
        </button>
      </footer>
    </>
  )
}
