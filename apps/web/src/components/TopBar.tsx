import { DropdownMenu } from 'radix-ui'
import { useEditor } from '../store.ts'
import { newDocument, openFile, openSample, saveFile, useDocument } from '../document.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'
import { driveAvailable, isConnected } from '../drive/auth.ts'
import { disconnectDrive, openFromDrive, saveToDrive } from '../drive/sync.ts'
import { useUi } from '../ui.ts'
import { Dialogs } from './Dialogs.tsx'
import { toggleTheme, useTheme } from '../theme.ts'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = isMac ? '⌘' : 'Ctrl'
const SHIFT = isMac ? '⇧' : 'Mayús'

export function TopBar() {
  const title = useEditor((s) => s.diagram.title)
  const canUndo = useEditor((s) => s.past.length > 0)
  const canRedo = useEditor((s) => s.future.length > 0)

  return (
    <header className="topbar">
      <div className="topbar-doc">
        <button type="button" className="home-link" title="Inicio: recientes y diagramas nuevos" onClick={() => useUi.setState({ homeOpen: true })}>
          <svg className="logo" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
            <rect width="24" height="24" rx="7" />
            <path d="M6.5 6.5h11v11h-11z M12 6.5v6 M12 12.5h5.5" />
          </svg>
          <span className="brand">Draw</span>
        </button>
        <span className="divider topbar-wide" />
        <FileMenu />
        <input
          className="doc-name"
          aria-label="Nombre del diagrama"
          value={title ?? ''}
          placeholder="sin-titulo"
          onChange={(e) => useEditor.getState().setTitle(e.target.value || undefined)}
        />
        <span className="doc-ext">.draw.yml</span>
        <SaveBadge />
      </div>
      <ThemeButton />
      <button type="button" className="icon-button topbar-undo" aria-label="Deshacer" disabled={!canUndo} onClick={() => useEditor.getState().undo()}>
        <Icon d={icons.undo} />
      </button>
      <MoreMenu canRedo={canRedo} />
      <div className="topbar-history">
        <button type="button" className="icon-button" aria-label="Deshacer" title={`Deshacer (${MOD}+Z)`} disabled={!canUndo} onClick={() => useEditor.getState().undo()}>
          <Icon d={icons.undo} />
        </button>
        <button type="button" className="icon-button" aria-label="Rehacer" title={`Rehacer (${MOD}+Mayús+Z)`} disabled={!canRedo} onClick={() => useEditor.getState().redo()}>
          <Icon d={icons.redo} />
        </button>
      </div>
      <div className="topbar-actions">
        <button type="button" className="button ghost" title={`Presentar (${isMac ? '⌥' : 'Alt'}+P)`} onClick={() => useUi.setState({ presenting: 0 })}>
          Presentar
        </button>
        <button type="button" className="button secondary" onClick={() => useUi.setState({ shareOpen: true })}>
          Compartir
        </button>
        <button type="button" className="button primary" onClick={() => useUi.setState({ exportOpen: true })}>
          Exportar
        </button>
        <Dialogs />
      </div>
    </header>
  )
}

/** What does not fit in the top bar below 960px, from the "Editor-movil" board. */
function MoreMenu({ canRedo }: { canRedo: boolean }) {
  const { choice, system } = useTheme()
  const dark = (choice === 'system' ? system : choice) === 'dark'
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" className="icon-button more-trigger" aria-label="Más acciones">
          <Icon d={icons.more} size={20} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu menu-touch" align="end" sideOffset={6} collisionPadding={8}>
          <IconItem icon={icons.redo} label="Rehacer" disabled={!canRedo} onSelect={() => useEditor.getState().redo()} />
          <DropdownMenu.Separator className="menu-separator" />
          <IconItem icon={icons.link} label="Compartir…" onSelect={() => useUi.setState({ shareOpen: true })} />
          <IconItem icon={icons.play} label="Presentar" onSelect={() => useUi.setState({ presenting: 0 })} />
          <IconItem icon={icons.search} label="Buscar en el diagrama" onSelect={() => useUi.setState({ paletteOpen: true })} />
          <DropdownMenu.Separator className="menu-separator" />
          <IconItem icon={dark ? icons.sun : icons.moon} label={dark ? 'Tema claro' : 'Tema oscuro'} onSelect={toggleTheme} />
          {/* A side submenu has no room on a phone, so the file actions follow as a section. */}
          <DropdownMenu.Separator className="menu-separator" />
          <DropdownMenu.Label className="menu-label">Archivo</DropdownMenu.Label>
          <FileMenuItems />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function IconItem({ icon, label, disabled, onSelect }: { icon: string; label: string; disabled?: boolean; onSelect: () => void }) {
  return (
    <DropdownMenu.Item className="menu-item" disabled={disabled} onSelect={onSelect}>
      <span className="menu-item-label">
        <Icon d={icon} size={18} />
        {label}
      </span>
    </DropdownMenu.Item>
  )
}

function FileMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" className="icon-button file-menu-trigger" aria-label="Menú Archivo" title="Archivo">
          <Icon d={icons.file} size={15} />
          <Icon d={icons.chevronDown} size={12} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu" align="start" sideOffset={6}>
          <FileMenuItems />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function FileMenuItems() {
  const linkedToDrive = useDocument((s) => s.drive !== null)
  return (
    <>
      <MenuItem label="Inicio y recientes" onSelect={() => useUi.setState({ homeOpen: true })} />
      <DropdownMenu.Separator className="menu-separator" />
      <MenuItem label="Nuevo diagrama" onSelect={newDocument} />
      <MenuItem label="Nuevo desde plantilla…" onSelect={() => useUi.setState({ templatesOpen: true })} />
      <MenuItem label="Abrir…" keys={[MOD, 'O']} onSelect={() => void openFile()} />
      <MenuItem label="Abrir ejemplo" onSelect={openSample} />
      <MenuItem label="Generar desde Kubernetes, Compose o Terraform…" onSelect={() => useUi.setState({ generateOpen: true })} />
      <DropdownMenu.Separator className="menu-separator" />
      <MenuItem label="Guardar" keys={[MOD, 'S']} onSelect={() => void saveFile()} />
      <MenuItem label="Guardar como…" keys={[SHIFT, MOD, 'S']} onSelect={() => void saveFile(true)} />
      <DropdownMenu.Separator className="menu-separator" />
      {driveAvailable() ? (
        <>
          <MenuItem label="Abrir desde Google Drive…" onSelect={() => void openFromDrive()} />
          <MenuItem label={linkedToDrive ? 'Guardar en Drive' : 'Guardar en Drive…'} onSelect={() => void saveToDrive()} />
          {linkedToDrive && <MenuItem label="Guardar en Drive como…" onSelect={() => void saveToDrive(true)} />}
          {isConnected() && <MenuItem label="Desconectar Google Drive" onSelect={disconnectDrive} />}
            </>
          ) : (
            <DropdownMenu.Item className="menu-item" disabled>
              <span>Google Drive no está configurado</span>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Separator className="menu-separator" />
          <MenuItem label="Historial de versiones" keys={[isMac ? '⌥' : 'Alt', MOD, 'H']} onSelect={() => useUi.setState({ historyOpen: true })} />
    </>
  )
}

function MenuItem({ label, keys, onSelect }: { label: string; keys?: string[]; onSelect: () => void }) {
  return (
    <DropdownMenu.Item className="menu-item" onSelect={onSelect}>
      <span>{label}</span>
      {keys && (
        <span className="keys">
          {keys.map((k) => (
            <kbd key={k}>{k}</kbd>
          ))}
        </span>
      )}
    </DropdownMenu.Item>
  )
}

/** Save state, as in the "Estados de guardado" board: the draft is local, the file is optional. */
function SaveBadge() {
  const source = useEditor((s) => s.source)
  const { fileName, savedSource, draft, drive, driveStatus, driveError } = useDocument()

  if (drive) {
    // Linked to Drive: its state wins, as in the "Estados de guardado" board.
    const changed = savedSource !== source
    const state =
      driveStatus === 'saving'
        ? { tone: 'neutral', text: 'Guardando…', detail: 'Subiendo los cambios a Drive.' }
        : driveStatus === 'offline'
          ? { tone: 'warning', text: 'Sin conexión', detail: 'Se guarda en este equipo y se sube al volver.' }
          : driveStatus === 'conflict'
            ? { tone: 'danger', text: 'Conflicto con Drive', detail: 'Hay una versión más nueva en Drive.' }
            : driveStatus === 'reconnect'
              ? { tone: 'warning', text: 'Conecta Drive de nuevo', detail: `Los cambios están a salvo en este equipo. ${driveError ?? ''}` }
              : driveStatus === 'error'
                ? { tone: 'danger', text: 'No se pudo guardar en Drive', detail: driveError ?? '' }
                : changed
                  ? { tone: 'neutral', text: 'Cambios en cola', detail: 'Se subirán a Drive en unos segundos.' }
                  : { tone: 'success', text: 'Guardado en Drive', detail: drive.name }
    const action = driveStatus === 'reconnect' || driveStatus === 'error' || driveStatus === 'conflict'
    return (
      <button type="button" className={`badge tone-${state.tone} badge-button`} title={state.detail} disabled={!action} onClick={() => void saveToDrive()}>
        <span className="dot" />
        {state.text}
      </button>
    )
  }

  let tone = 'info'
  let text = 'Solo en este equipo'
  let detail = 'Borrador guardado en este navegador. Usa Guardar para crear un archivo.'
  if (draft === 'saving') {
    tone = 'neutral'
    text = 'Guardando…'
  } else if (draft === 'error') {
    tone = 'danger'
    text = 'No se pudo guardar el borrador'
    detail = 'El navegador no permite guardar datos locales.'
  } else if (fileName && savedSource === source) {
    tone = 'success'
    text = `Guardado en ${fileName}`
    detail = 'El archivo coincide con el diagrama.'
  } else if (fileName) {
    tone = 'warning'
    text = 'Cambios sin guardar'
    detail = `El borrador está a salvo en este equipo, pero ${fileName} no tiene los últimos cambios.`
  }
  return (
    <span className={`badge tone-${tone}`} title={detail} role="status">
      <span className="dot" />
      {text}
    </span>
  )
}

/** Quick switch between light and dark, from the top bar. */
function ThemeButton() {
  const { choice, system } = useTheme()
  const dark = (choice === 'system' ? system : choice) === 'dark'
  return (
    <button
      type="button"
      className="icon-button topbar-wide"
      aria-label={dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
      title={`${dark ? 'Tema claro' : 'Tema oscuro'}${choice === 'system' ? ' (ahora sigue al sistema)' : ''}`}
      onClick={toggleTheme}
    >
      <Icon d={dark ? icons.sun : icons.moon} />
    </button>
  )
}
