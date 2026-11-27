import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

const tools = [
  { id: 'select', name: 'Seleccionar', icon: icons.pointer },
  { id: 'pan', name: 'Mover el lienzo', icon: icons.hand },
  { id: 'connect', name: 'Conectar', icon: icons.connector },
  { id: 'text', name: 'Texto', icon: icons.text },
  { id: 'note', name: 'Nota', icon: icons.note },
  { id: 'container', name: 'Contenedor', icon: icons.container },
  { id: 'image', name: 'Imagen', icon: icons.image },
] as const

export function ToolRail() {
  return (
    <nav className="toolrail" aria-label="Herramientas">
      {tools.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={tool.id === 'select' ? 'tool is-active' : 'tool'}
          aria-label={tool.name}
          aria-pressed={tool.id === 'select'}
          title={tool.name}
        >
          <Icon d={tool.icon} size={18} />
        </button>
      ))}
      <span className="toolrail-spacer" />
      <button type="button" className="tool" aria-label="Generar con Claude" title="Generar con Claude" disabled>
        <Icon d={icons.magic} size={18} />
      </button>
      <button type="button" className="tool" aria-label="Comentarios" title="Comentarios" disabled>
        <Icon d={icons.comment} size={18} />
      </button>
    </nav>
  )
}
