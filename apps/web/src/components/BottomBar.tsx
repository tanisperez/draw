import { toggleSheet, useUi } from '../ui.ts'
import { useAddAtCenter } from '../canvas/useAddAtCenter.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

/** Phone toolbar from the "Editor-movil" board; CSS shows it in place of the rail. */
export function BottomBar() {
  const tool = useUi((s) => s.tool)
  const sheet = useUi((s) => s.sheet)
  const tab = useUi((s) => s.inspectorTab)
  const add = useAddAtCenter()
  const showing = (name: 'library' | 'properties' | 'comments') => (name === 'library' ? sheet === 'library' : sheet === 'inspector' && tab === name)
  return (
    <nav className="bottombar" aria-label="Herramientas">
      <button type="button" className={showing('library') ? 'is-active is-accent' : 'is-accent'} aria-pressed={showing('library')} onClick={() => toggleSheet('library')}>
        <Icon d={icons.plus} size={22} />
        Añadir
      </button>
      <button type="button" className={tool === 'select' ? 'is-active' : undefined} aria-pressed={tool === 'select'} onClick={() => useUi.setState({ tool: 'select' })}>
        <Icon d={icons.pointer} size={20} />
        Seleccionar
      </button>
      <button type="button" onClick={() => add('group')}>
        <Icon d={icons.container} size={20} />
        Contenedor
      </button>
      <button type="button" className={showing('properties') ? 'is-active' : undefined} aria-pressed={showing('properties')} onClick={() => toggleSheet('inspector', 'properties')}>
        <Icon d={icons.sliders} size={20} />
        Propiedades
      </button>
      <button type="button" className={showing('comments') ? 'is-active' : undefined} aria-pressed={showing('comments')} onClick={() => toggleSheet('inspector', 'comments')}>
        <Icon d={icons.comment} size={20} />
        Comentarios
      </button>
    </nav>
  )
}
