import { useState, type DragEvent } from 'react'
import { useReactFlow } from '@xyflow/react'
import { catalog, type ComponentInfo } from '@pianta/core'
import { COMPONENT_MIME } from '../canvas/dnd.ts'
import { useEditor } from '../store.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

function matches(item: ComponentInfo, query: string): boolean {
  const q = query.trim().toLowerCase()
  return q === '' || [item.name, item.id, item.category].some((text) => text.toLowerCase().includes(q))
}

export function Library() {
  const [query, setQuery] = useState('')
  const { screenToFlowPosition } = useReactFlow()
  const items = catalog.filter((item) => matches(item, query))
  const categories = [...new Set(items.map((c) => c.category))]

  /** Adds a component at the center of the visible canvas. */
  const add = (type: string) => {
    const pane = document.querySelector('.editor-canvas')?.getBoundingClientRect()
    if (!pane) return
    const center = screenToFlowPosition({ x: pane.left + pane.width / 2, y: pane.top + pane.height / 2 })
    useEditor.getState().addComponent(type, { x: center.x - 96, y: center.y - 32 })
  }
  const onDragStart = (event: DragEvent, type: string) => {
    event.dataTransfer.setData(COMPONENT_MIME, type)
    event.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <aside className="panel library" aria-label="Biblioteca">
      <h2 className="panel-title">Biblioteca</h2>
      <label className="search">
        <Icon d={icons.search} size={14} />
        <input
          type="search"
          placeholder="Buscar componente"
          aria-label="Buscar componente"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <span className="keys">
          <kbd>⌘</kbd>
          <kbd>K</kbd>
        </span>
      </label>
      {categories.length === 0 && <p className="empty">Ningún componente coincide con «{query}».</p>}
      {categories.map((category) => {
        const group = items.filter((c) => c.category === category)
        return (
          <section key={category} className="library-group">
            <h3 className="library-group-title">
              <Icon d={icons.chevronDown} size={14} />
              <span>{category}</span>
              <span className="count">{group.length}</span>
            </h3>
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
                    <Icon d={item.icon} size={22} />
                    <span>{item.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </aside>
  )
}
