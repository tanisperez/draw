import { DropdownMenu } from 'radix-ui'
import { useEditor } from '../store.ts'
import { newDocument, openFile, openSample, saveFile, useDocument } from '../document.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'
import { ExportDialog } from './ExportDialog.tsx'
import { CommandPalette } from './CommandPalette.tsx'
import { ImportDialog } from './ImportDialog.tsx'
import { ShareDialog } from './ShareDialog.tsx'
import { TemplateGallery } from './TemplateGallery.tsx'
import { HistoryDialog } from './HistoryDialog.tsx'
import { GenerateDialog } from './GenerateDialog.tsx'
import { useUi } from '../ui.ts'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = isMac ? '⌘' : 'Ctrl'
const SHIFT = isMac ? '⇧' : 'Mayús'

export function TopBar() {
  const title = useEditor((s) => s.diagram.title)
  const canUndo = useEditor((s) => s.past.length > 0)
  const canRedo = useEditor((s) => s.future.length > 0)
  const { exportOpen, paletteOpen } = useUi()

  return (
    <header className="topbar">
      <div className="topbar-doc">
        <svg className="logo" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
          <rect width="24" height="24" rx="7" />
          <path d="M6.5 6.5h11v11h-11z M12 6.5v6 M12 12.5h5.5" />
        </svg>
        <span className="brand">Draw</span>
        <span className="divider" />
        <FileMenu />
        <input
          className="doc-name"
          aria-label="Nombre del diagrama"
          value={title ?? ''}
          placeholder="sin-titulo"
          onChange={(e) => useEditor.getState().setTitle(e.target.value || undefined)}
        />
        <span className="doc-ext">.draw.yaml</span>
        <SaveBadge />
      </div>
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
        <ShareDialog />
        <button type="button" className="button primary" onClick={() => useUi.setState({ exportOpen: true })}>
          Exportar
        </button>
        <ExportDialog open={exportOpen} onOpenChange={(open) => useUi.setState({ exportOpen: open })} />
        <ImportDialog />
        <TemplateGallery />
        <HistoryDialog />
        <GenerateDialog />
        <CommandPalette open={paletteOpen} onOpenChange={(open) => useUi.setState({ paletteOpen: open })} />
      </div>
    </header>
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
          <MenuItem label="Nuevo diagrama" onSelect={newDocument} />
          <MenuItem label="Nuevo desde plantilla…" onSelect={() => useUi.setState({ templatesOpen: true })} />
          <MenuItem label="Abrir…" keys={[MOD, 'O']} onSelect={() => void openFile()} />
          <MenuItem label="Abrir ejemplo" onSelect={openSample} />
          <MenuItem label="Generar desde Kubernetes, Compose o Terraform…" onSelect={() => useUi.setState({ generateOpen: true })} />
          <DropdownMenu.Separator className="menu-separator" />
          <MenuItem label="Guardar" keys={[MOD, 'S']} onSelect={() => void saveFile()} />
          <MenuItem label="Guardar como…" keys={[SHIFT, MOD, 'S']} onSelect={() => void saveFile(true)} />
          <DropdownMenu.Separator className="menu-separator" />
          <MenuItem label="Historial de versiones" keys={[isMac ? '⌥' : 'Alt', MOD, 'H']} onSelect={() => useUi.setState({ historyOpen: true })} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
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
  const { fileName, savedSource, draft } = useDocument()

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
