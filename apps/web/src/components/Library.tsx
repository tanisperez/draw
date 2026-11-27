import { catalog } from '../canvas/catalog.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

export function Library() {
  const categories = [...new Set(catalog.map((c) => c.category))]
  return (
    <aside className="panel library" aria-label="Biblioteca">
      <h2 className="panel-title">Biblioteca</h2>
      <label className="search">
        <Icon d={icons.search} size={14} />
        <input type="search" placeholder="Buscar componente" aria-label="Buscar componente" />
        <span className="keys">
          <kbd>⌘</kbd>
          <kbd>K</kbd>
        </span>
      </label>
      {categories.map((category) => {
        const items = catalog.filter((c) => c.category === category)
        return (
          <section key={category} className="library-group">
            <h3 className="library-group-title">
              <Icon d={icons.chevronDown} size={14} />
              <span>{category}</span>
              <span className="count">{items.length}</span>
            </h3>
            <ul className="library-grid">
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" className="library-item" title={item.id}>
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
