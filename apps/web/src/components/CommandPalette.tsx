import { useMemo, useState, type KeyboardEvent } from 'react'
import { Dialog } from 'radix-ui'
import { useReactFlow } from '@xyflow/react'
import { absoluteBox, catalog, categoryName, componentInfo, cssPaint, iconMarkup } from '@draw/core'
import { VIEWS, useEditor, type ViewId } from '../store.ts'
import { newDocument, openFile, openSample, saveFile } from '../document.ts'
import { useAddAtCenter } from '../canvas/useAddAtCenter.ts'
import { setCodeOpen, togglePanel, useUi } from '../ui.ts'
import { setThemeChoice, toggleTheme } from '../theme.ts'
import { driveAvailable } from '../drive/auth.ts'
import { openFromDrive, saveToDrive } from '../drive/sync.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

interface Item {
  key: string
  group: string
  title: string
  detail?: string
  /** Extra words that find the item without being shown. */
  keywords?: string[]
  icon?: string
  keys?: string[]
  run: () => void
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = isMac ? '⌘' : 'Ctrl'
const ALT = isMac ? '⌥' : 'Alt'
const SHIFT = isMac ? '⇧' : 'Mayús'

function score(text: string, query: string): number {
  const t = text.toLowerCase()
  if (t.startsWith(query)) return 3
  if (t.split(/[\s.·/-]+/).some((word) => word.startsWith(query))) return 2
  return t.includes(query) ? 1 : 0
}

/**
 * Command palette from the dark editor board: components to add, actions after
 * ">" and elements of the diagram after "@".
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim palette-scrim" />
        <Dialog.Content className="palette" aria-describedby={undefined}>
          <Dialog.Title className="visually-hidden">Paleta de comandos</Dialog.Title>
          {open && <PaletteBody close={() => onOpenChange(false)} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function PaletteBody({ close }: { close: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const diagram = useEditor((s) => s.diagram)
  const add = useAddAtCenter()
  const { setCenter } = useReactFlow()
  // Read while open: closing the palette clears it before the chosen action runs.
  const addAt = useUi((s) => s.paletteAddAt)

  const items = useMemo(() => {
    const mode = query.startsWith('>') ? 'actions' : query.startsWith('@') ? 'diagram' : 'all'
    const q = (mode === 'all' ? query : query.slice(1)).trim().toLowerCase()
    const editor = useEditor.getState()

    const components: Item[] = catalog.map((c) => ({
      key: `c:${c.id}`,
      group: 'Añadir componente',
      title: c.name,
      detail: categoryName(c.category),
      keywords: c.keywords,
      icon: iconMarkup(c.id, cssPaint, 0, 0, 24),
      keys: ['↵'],
      run: () => (addAt ? editor.addComponent(c.id, addAt) : add(c.id)),
    }))
    const actions: Item[] = [
      { key: 'a:layout', group: 'Acciones', title: 'Autolayout', detail: 'del diagrama o del contenedor seleccionado', keys: [ALT, 'L'], run: () => void editor.autolayout() },
      { key: 'a:fit', group: 'Acciones', title: 'Ajustar a la vista', run: () => editor.requestFit() },
      { key: 'a:new', group: 'Acciones', title: 'Nuevo diagrama', run: newDocument },
      { key: 'a:templates', group: 'Acciones', title: 'Nuevo desde plantilla…', run: () => useUi.setState({ templatesOpen: true }) },
      { key: 'a:open', group: 'Acciones', title: 'Abrir…', keys: [MOD, 'O'], run: () => void openFile() },
      { key: 'a:sample', group: 'Acciones', title: 'Abrir ejemplo', run: openSample },
      ...(driveAvailable()
        ? [
            { key: 'a:drive-open', group: 'Acciones', title: 'Abrir desde Google Drive…', run: () => void openFromDrive() },
            { key: 'a:drive-save', group: 'Acciones', title: 'Guardar en Drive', run: () => void saveToDrive() },
          ]
        : []),
      { key: 'a:save', group: 'Acciones', title: 'Guardar', keys: [MOD, 'S'], run: () => void saveFile() },
      { key: 'a:saveas', group: 'Acciones', title: 'Guardar como…', keys: [SHIFT, MOD, 'S'], run: () => void saveFile(true) },
      { key: 'a:export', group: 'Acciones', title: 'Exportar…', run: () => useUi.setState({ exportOpen: true }) },
      { key: 'a:share', group: 'Acciones', title: 'Compartir…', detail: 'enlace con el diagrama dentro', run: () => useUi.setState({ shareOpen: true }) },
      { key: 'a:generate', group: 'Acciones', title: 'Generar desde código…', detail: 'Kubernetes, OpenShift, docker-compose o Terraform', run: () => useUi.setState({ generateOpen: true }) },
      { key: 'a:present', group: 'Acciones', title: 'Presentar', keys: [ALT, 'P'], run: () => useUi.setState({ presenting: 0 }) },
      { key: 'a:step', group: 'Acciones', title: 'Añadir paso de presentación', detail: 'con la selección actual', run: () => useEditor.getState().addStep() },
      { key: 'a:history', group: 'Acciones', title: 'Historial de versiones', keys: [ALT, MOD, 'H'], run: () => useUi.setState({ historyOpen: true }) },
      { key: 'a:library', group: 'Acciones', title: 'Plegar o desplegar la biblioteca', keys: [ALT, '1'], run: () => togglePanel('library') },
      { key: 'a:inspector', group: 'Acciones', title: 'Plegar o desplegar las propiedades', keys: [ALT, '2'], run: () => togglePanel('inspector') },
      { key: 'a:code', group: 'Acciones', title: 'Mostrar u ocultar el código YAML', keys: [ALT, 'Y'], run: () => setCodeOpen(!useUi.getState().codeOpen) },
      { key: 'a:theme', group: 'Acciones', title: 'Cambiar entre tema claro y oscuro', run: toggleTheme },
      { key: 'a:theme-system', group: 'Acciones', title: 'Tema: seguir al sistema', run: () => setThemeChoice('system') },
      { key: 'a:undo', group: 'Acciones', title: 'Deshacer', keys: [MOD, 'Z'], run: editor.undo },
      { key: 'a:redo', group: 'Acciones', title: 'Rehacer', keys: [SHIFT, MOD, 'Z'], run: editor.redo },
      ...(Object.keys(VIEWS) as ViewId[]).map((id) => ({ key: `v:${id}`, group: 'Acciones', title: `Vista: ${VIEWS[id].label}`, run: () => editor.setView(id) })),
    ]
    const nodes: Item[] = diagram.nodes.map((node) => ({
      key: `n:${node.id}`,
      group: 'En el diagrama',
      title: `${node.label ?? node.id}`,
      detail: node.sub ?? componentInfo(node.type).name,
      icon: iconMarkup(node.type, cssPaint, 0, 0, 24),
      run: () => {
        const box = absoluteBox(diagram, node.id)
        editor.select({ nodes: [node.id], edges: [] })
        if (box) void setCenter(box.x + box.w / 2, box.y + box.h / 2, { zoom: 1, duration: 250 })
      },
    }))

    const pool = mode === 'actions' ? actions : mode === 'diagram' ? nodes : [...components, ...actions, ...nodes]
    if (q === '') return mode === 'all' ? [...components.slice(0, 6), ...actions.slice(0, 5)] : pool
    return pool
      .map((item) => {
        const keyword = item.keywords?.find((k) => score(k, q) > 0)
        const s = Math.max(score(item.title, q), score(item.detail ?? '', q) - 1, keyword ? score(keyword, q) - 0.5 : 0, item.key.toLowerCase().includes(q) ? 1 : 0)
        // Show which product name matched, as in "Kafka · Mensajería y eventos".
        return { item: keyword && score(item.title, q) === 0 ? { ...item, detail: `${keyword} · ${item.detail}` } : item, s }
      })
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map((x) => x.item)
  }, [query, diagram, add, setCenter, addAt])

  const current = Math.min(active, Math.max(items.length - 1, 0))
  const choose = (item: Item | undefined) => {
    if (!item) return
    close()
    // Run once the palette has closed, so a dialog the action opens keeps the focus.
    setTimeout(item.run, 0)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((current + 1) % Math.max(items.length, 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((current - 1 + items.length) % Math.max(items.length, 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(items[current])
    }
  }

  return (
    <div className="palette-body" onKeyDown={onKeyDown}>
      <label className="palette-input">
        <Icon d={icons.search} />
        <input
          autoFocus
          value={query}
          placeholder="Buscar componente, «>» para acciones, «@» en el diagrama"
          aria-label="Buscar"
          aria-controls="palette-list"
          aria-activedescendant={items[current] ? `palette-${items[current].key}` : undefined}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
        />
        <kbd>Esc</kbd>
      </label>
      <ul className="palette-list" id="palette-list" role="listbox" aria-label="Resultados">
        {items.length === 0 && <li className="palette-empty">Sin resultados.</li>}
        {items.map((item, i) => {
          const header = i === 0 || items[i - 1].group !== item.group ? item.group : null
          return (
            <li key={item.key} role="presentation">
              {header && <div className="palette-group">{header}</div>}
              <div
                id={`palette-${item.key}`}
                role="option"
                aria-selected={i === current}
                className={i === current ? 'palette-item is-active' : 'palette-item'}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(item)}
              >
                {item.icon ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: item.icon }} />
                ) : (
                  <span className="palette-icon">
                    <Icon d={icons.command} size={14} />
                  </span>
                )}
                <span className="palette-title">{item.title}</span>
                {item.detail && <span className="palette-detail">{item.detail}</span>}
                {item.keys && (
                  <span className="keys">
                    {item.keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <footer className="palette-hints">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> moverse
        </span>
        <span>
          <kbd>↵</kbd> elegir
        </span>
        <span>Escribe «&gt;» para acciones · «@» para buscar en el diagrama</span>
      </footer>
    </div>
  )
}
