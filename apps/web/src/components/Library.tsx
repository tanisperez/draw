import { useState, type DragEvent } from 'react'
import { CATEGORIES, catalog, categoryName, cssPaint, iconMarkup, type ComponentInfo } from '@pianta/core'
import { COMPONENT_MIME } from '../canvas/dnd.ts'
import { useAddAtCenter } from '../canvas/useAddAtCenter.ts'
import { useUi } from '../ui.ts'

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

function matches(item: ComponentInfo, query: string): boolean {
  const q = query.trim().toLowerCase()
  return q === '' || [item.name, item.id, categoryName(item.category), ...item.keywords].some((text) => text.toLowerCase().includes(q))
}

export function Library() {
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const add = useAddAtCenter()
  const items = catalog.filter((item) => matches(item, query))
  const searching = query.trim() !== ''

  const toggle = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const onDragStart = (event: DragEvent, type: string) => {
    event.dataTransfer.setData(COMPONENT_MIME, type)
    event.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <aside className="panel library" aria-label="Biblioteca">
      <h2 className="panel-title">Biblioteca</h2>
      <label className="search">
        <Icon d={icons.search} size={14} />
        <input type="search" placeholder="Buscar componente" aria-label="Buscar componente" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="keys palette-hint" title="Abrir la paleta de comandos" onClick={() => useUi.setState({ paletteOpen: true })}>
          <kbd>{MOD}</kbd>
          <kbd>K</kbd>
        </button>
      </label>
      {items.length === 0 && <p className="empty">Ningún componente coincide con «{query}».</p>}
      {CATEGORIES.map((category) => {
        const group = items.filter((c) => c.category === category.id)
        if (group.length === 0) return null
        const open = searching || !collapsed.has(category.id)
        return (
          <section key={category.id} className="library-group">
            <h3 className="library-group-title">
              <button type="button" aria-expanded={open} onClick={() => toggle(category.id)}>
                <span className={open ? 'chevron' : 'chevron is-closed'}>
                  <Icon d={icons.chevronDown} size={14} />
                </span>
                <span className="library-dot" style={{ background: `var(--cat-${category.id})` }} />
                <span className="library-group-name">{category.name}</span>
                <span className="count">{group.length}</span>
              </button>
            </h3>
            {open && (
              <ul className="library-grid">
                {group.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="library-item"
                      title={`${item.name} · ${item.id}`}
                      draggable
                      onDragStart={(e) => onDragStart(e, item.id)}
                      onClick={() => add(item.id)}
                    >
                      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconMarkup(item.id, cssPaint, 0, 0, 32) }} />
                      <span>{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </aside>
  )
}
