import { useEffect, useMemo, useState } from 'react'
import { Dialog } from 'radix-ui'
import { cssPaint, parseDiagram, renderSvg } from '@draw/core'
import { useUi } from '../ui.ts'
import { hasUnsavedChanges, newDocument, openFile, openText } from '../document.ts'
import { listRecents, mergeDriveFiles, relativeTime, setPinned, type Recent } from '../recents.ts'
import { accessToken, driveAvailable, isConnected } from '../drive/auth.ts'
import { listDiagrams } from '../drive/api.ts'
import { openDriveFile } from '../drive/sync.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

type Section = 'home' | 'recent' | 'pinned' | 'drive'

const TITLES: Record<Section, string> = { home: 'Recientes', recent: 'Recientes', pinned: 'Fijados', drive: 'Diagramas de Draw' }

/**
 * Home screen from the "Inicio" board: recents from this device and Drive,
 * pinned diagrams and ways to start a new one. It opens on demand over the
 * editor; the app still starts on the last draft.
 */
export function Home() {
  const open = useUi((s) => s.homeOpen)
  return (
    <Dialog.Root open={open} onOpenChange={(value) => useUi.setState({ homeOpen: value })}>
      <Dialog.Portal>
        <Dialog.Content className="home" aria-describedby={undefined}>
          {open && <HomeBody />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const close = () => useUi.setState({ homeOpen: false })

function HomeBody() {
  const [recents, setRecents] = useState<Recent[] | null>(null)
  const [section, setSection] = useState<Section>('home')
  const [query, setQuery] = useState('')
  const [connected, setConnected] = useState(isConnected)
  const [driveError, setDriveError] = useState<string | null>(null)
  // Ages on the cards are read once, when the home screen opens.
  const [now] = useState(Date.now)

  const loadWithDrive = () =>
    Promise.all([listRecents(), accessToken(false).then(listDiagrams)])
      .then(([local, files]) => setRecents(mergeDriveFiles(local, files)))
      .catch((error: unknown) => setDriveError(error instanceof Error ? error.message : String(error)))
  // Local recents show at once, even offline; Drive's list is merged in when it arrives.
  useEffect(() => {
    void listRecents().then(setRecents)
    if (isConnected()) void loadWithDrive()
  }, [])

  const connect = async () => {
    try {
      await accessToken(true)
      setConnected(true)
      setDriveError(null)
      await loadWithDrive()
    } catch (error) {
      setDriveError(error instanceof Error ? error.message : String(error))
    }
  }

  const togglePin = async (recent: Recent) => {
    await setPinned(recent.key, !recent.pinned)
    setRecents((list) => list?.map((r) => (r.key === recent.key ? { ...r, pinned: !r.pinned } : r)) ?? null)
  }

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return (recents ?? []).filter(
      (r) =>
        (section === 'pinned' ? r.pinned : section === 'drive' ? r.kind === 'drive' : true) &&
        (!needle || r.title.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle)),
    )
  }, [recents, section, query])
  const pinnedCount = recents?.filter((r) => r.pinned).length ?? 0
  const drive = driveAvailable()

  return (
    <>
      <header className="home-top">
        <div className="home-brand">
          <svg className="logo" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
            <rect width="24" height="24" rx="7" />
            <path d="M6.5 6.5h11v11h-11z M12 6.5v6 M12 12.5h5.5" />
          </svg>
          <Dialog.Title className="brand">Draw</Dialog.Title>
        </div>
        <label className="home-search">
          <Icon d={icons.search} size={14} />
          <input type="search" placeholder="Buscar diagramas" aria-label="Buscar diagramas" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="home-top-actions">
          <Dialog.Close className="button secondary home-back">
            <Icon d={icons.chevronLeft} size={14} />
            Volver al diagrama
          </Dialog.Close>
          {drive && connected && (
            <span className="badge tone-success">
              <Icon d={icons.drive} size={13} />
              Drive conectado
            </span>
          )}
        </div>
      </header>

      <nav className="home-nav" aria-label="Secciones">
        <NavItem icon={icons.file} label="Inicio" active={section === 'home'} onClick={() => setSection('home')} />
        <NavItem icon={icons.clock} label="Recientes" active={section === 'recent'} onClick={() => setSection('recent')} />
        <NavItem icon={icons.pin} label="Fijados" count={pinnedCount} active={section === 'pinned'} onClick={() => setSection('pinned')} />
        <NavItem
          icon={icons.layers}
          label="Plantillas"
          onClick={() => {
            close()
            useUi.setState({ templatesOpen: true })
          }}
        />
        {drive && (
          <>
            <span className="home-nav-heading">Google Drive</span>
            <NavItem icon={icons.drive} label="Diagramas de Draw" active={section === 'drive'} onClick={() => setSection('drive')} />
            <p className="home-nav-note">
              <Icon d={icons.drive} size={13} />
              Solo ve lo que Draw crea o abres con él
            </p>
          </>
        )}
      </nav>

      <main className="home-main">
        {section === 'home' && !query && (
          <section aria-labelledby="home-new">
            <h2 id="home-new" className="home-heading">
              Nuevo diagrama
            </h2>
            <div className="home-new">
              <NewItem icon={icons.plus} label="En blanco" onClick={() => (close(), newDocument())} />
              <NewItem icon={icons.layers} label="Desde plantilla" onClick={() => (close(), useUi.setState({ templatesOpen: true }))} />
              <NewItem icon={icons.magic} label="Desde código" onClick={() => (close(), useUi.setState({ generateOpen: true }))} />
              <NewItem icon={icons.upload} label="Importar draw.io" onClick={() => (close(), void openFile())} />
            </div>
          </section>
        )}
        <section aria-labelledby="home-list">
          <h2 id="home-list" className="home-heading">
            {query ? 'Resultados' : TITLES[section]}
          </h2>
          {section === 'drive' && drive && !connected && (
            <div className="home-empty">
              <p>Conecta Google Drive para ver tus diagramas de Draw guardados allí.</p>
              <button type="button" className="button secondary" onClick={() => void connect()}>
                Conectar Google Drive
              </button>
            </div>
          )}
          {driveError && <p className="field-note share-warning">No se pudo leer la lista de Drive: {driveError}</p>}
          {recents && shown.length === 0 && !(section === 'drive' && !connected) && <p className="home-empty">{emptyText(section, query)}</p>}
          <ul className="home-grid">
            {shown.map((recent) => (
              <li key={recent.key}>
                <RecentCard recent={recent} now={now} onPin={() => void togglePin(recent)} />
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  )
}

function emptyText(section: Section, query: string): string {
  if (query) return 'Ningún diagrama coincide con la búsqueda.'
  if (section === 'pinned') return 'Fija un diagrama para tenerlo siempre a mano.'
  if (section === 'drive') return 'No hay diagramas de Draw en tu Drive todavía.'
  return 'Los diagramas que abras o guardes aparecerán aquí.'
}

function NavItem({ icon, label, count, active = false, onClick }: { icon: string; label: string; count?: number; active?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`home-nav-item ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onClick}>
      <Icon d={icon} size={15} />
      <span>{label}</span>
      {count !== undefined && count > 0 && <span className="home-nav-count">{count}</span>}
    </button>
  )
}

function NewItem({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button type="button" className="home-new-item" onClick={onClick}>
      <span className="home-new-icon">
        <Icon d={icon} />
      </span>
      {label}
    </button>
  )
}

function RecentCard({ recent, now, onPin }: { recent: Recent; now: number; onPin: () => void }) {
  const thumbnail = useMemo(() => {
    if (!recent.source) return null
    const parsed = parseDiagram(recent.source)
    if (!parsed.ok || parsed.diagram.nodes.length === 0) return null
    return renderSvg(parsed.diagram, { paint: cssPaint, padding: 16, animations: false, background: false })
  }, [recent.source])
  return (
    <div className="home-card">
      <button type="button" className="home-card-open" onClick={() => void openRecent(recent)}>
        {thumbnail ? (
          <span className="home-thumb" role="img" aria-label={`Vista previa de ${recent.title}`} dangerouslySetInnerHTML={{ __html: thumbnail }} />
        ) : (
          <span className="home-thumb is-empty">
            <Icon d={icons.file} size={28} />
          </span>
        )}
        <span className="home-card-title">
          <strong>{recent.title}</strong>
          {recent.kind === 'drive' && (
            <span className="home-card-synced" title="Guardado en Drive">
              <Icon d={icons.check} size={13} />
            </span>
          )}
        </span>
        <span className="home-card-meta">
          <Icon d={recent.kind === 'drive' ? icons.drive : icons.folder} size={12} />
          {recent.kind === 'drive' ? 'Google Drive' : 'Este equipo'}
          <span className="home-card-when">· {relativeTime(recent.at, now)}</span>
        </span>
      </button>
      <button
        type="button"
        className={`icon-button home-pin ${recent.pinned ? 'is-active' : ''}`}
        aria-pressed={recent.pinned}
        aria-label={recent.pinned ? `Dejar de fijar ${recent.title}` : `Fijar ${recent.title}`}
        title={recent.pinned ? 'Dejar de fijar' : 'Fijar'}
        onClick={onPin}
      >
        <Icon d={icons.pin} size={14} />
      </button>
    </div>
  )
}

const failure = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Opens a recent diagram: from Drive, from its file on disk when the browser
 * kept a handle, or else from the last copy kept in this browser.
 */
async function openRecent(recent: Recent): Promise<void> {
  if (hasUnsavedChanges() && !window.confirm('El diagrama actual tiene cambios sin guardar en un archivo. ¿Abrir otro?')) return
  close()
  if (recent.kind === 'drive' && recent.driveId) {
    await openDriveFile({ id: recent.driveId, name: recent.name }).catch((error: unknown) => window.alert(`No se pudo abrir ${recent.name}: ${failure(error)}`))
    return
  }
  const handle = recent.fileHandle
  if (handle) {
    try {
      if ((await handle.queryPermission?.({ mode: 'read' })) !== 'granted') await handle.requestPermission?.({ mode: 'read' })
      const file = await handle.getFile()
      openText(file.name, await file.text(), handle)
      return
    } catch (error) {
      window.alert(`No se pudo leer ${recent.name} (${failure(error)}). Se abre la última copia guardada en este navegador.`)
    }
  }
  openText(recent.name, recent.source)
}
