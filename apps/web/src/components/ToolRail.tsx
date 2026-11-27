import { useUi, type Tool } from '../ui.ts'
import { useAddAtCenter } from '../canvas/useAddAtCenter.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

const modes: { id: Tool; name: string; icon: string; hint: string }[] = [
  { id: 'select', name: 'Seleccionar', icon: icons.pointer, hint: 'Arrastra en el lienzo para seleccionar varios elementos' },
  { id: 'pan', name: 'Mover el lienzo', icon: icons.hand, hint: 'Arrastra en el lienzo para desplazarlo' },
]

/** Tools not built yet stay visible, as in the design, but disabled. */
const upcoming = [
  { id: 'connect', name: 'Conectar', icon: icons.connector },
  { id: 'text', name: 'Texto', icon: icons.text },
  { id: 'note', name: 'Nota', icon: icons.note },
  { id: 'image', name: 'Imagen', icon: icons.image },
]

export function ToolRail() {
  const tool = useUi((s) => s.tool)
  const inspectorTab = useUi((s) => s.inspectorTab)
  const add = useAddAtCenter()
  return (
    <nav className="toolrail" aria-label="Herramientas">
      {modes.map((mode) => (
        <button
          key={mode.id}
          type="button"
          className={tool === mode.id ? 'tool is-active' : 'tool'}
          aria-label={mode.name}
          aria-pressed={tool === mode.id}
          title={`${mode.name}: ${mode.hint}`}
          onClick={() => useUi.setState({ tool: mode.id })}
        >
          <Icon d={mode.icon} size={18} />
        </button>
      ))}
      <button type="button" className="tool" aria-label="Añadir contenedor" title="Añadir un contenedor (grupo) en el centro" onClick={() => add('group')}>
        <Icon d={icons.container} size={18} />
      </button>
      {upcoming.map((item) => (
        <button key={item.id} type="button" className="tool" aria-label={`${item.name} (próximamente)`} title={`${item.name}: próximamente`} disabled>
          <Icon d={item.icon} size={18} />
        </button>
      ))}
      <span className="toolrail-spacer" />
      <button type="button" className="tool" aria-label="Generar con Claude (próximamente)" title="Generar con Claude: próximamente" disabled>
        <Icon d={icons.magic} size={18} />
      </button>
      <button
        type="button"
        className={inspectorTab === 'comments' ? 'tool is-active' : 'tool'}
        aria-label="Comentarios"
        aria-pressed={inspectorTab === 'comments'}
        title="Comentarios"
        onClick={() => useUi.setState({ inspectorTab: inspectorTab === 'comments' ? 'properties' : 'comments' })}
      >
        <Icon d={icons.comment} size={18} />
      </button>
    </nav>
  )
}
