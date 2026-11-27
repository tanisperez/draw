import { useReactFlow, useViewport } from '@xyflow/react'
import { isContainer } from '@pianta/core'
import { useEditor } from '../store.ts'
import { Icon } from '../components/Icon.tsx'
import { icons } from '../components/icons.ts'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** Floating toolbar at the bottom of the canvas: zoom and autolayout. */
export function CanvasToolbar({ readOnly = false }: { readOnly?: boolean }) {
  const { zoomIn, zoomOut } = useReactFlow()
  const { zoom } = useViewport()
  const layingOut = useEditor((s) => s.layingOut)
  const scoped = useEditor((s) => {
    if (s.selection.nodes.length !== 1) return false
    const node = s.diagram.nodes.find((n) => n.id === s.selection.nodes[0])
    return node !== undefined && isContainer(node.type)
  })
  return (
    <div className="canvas-toolbar" role="toolbar" aria-label="Lienzo">
      <button type="button" className="icon-button" aria-label="Alejar" onClick={() => void zoomOut({ duration: 150 })}>
        <Icon d={icons.minus} />
      </button>
      <button type="button" className="zoom-value" title="Ajustar a la vista" onClick={() => useEditor.getState().requestFit()}>
        {Math.round(zoom * 100)} %
      </button>
      <button type="button" className="icon-button" aria-label="Acercar" onClick={() => void zoomIn({ duration: 150 })}>
        <Icon d={icons.plus} />
      </button>
      {!readOnly && <span className="toolbar-divider" />}
      {!readOnly && (
        <button
          type="button"
          className="toolbar-button"
          disabled={layingOut}
          title={scoped ? 'Ordena el contenido del contenedor seleccionado' : 'Ordena todo el diagrama'}
          onClick={() => void useEditor.getState().autolayout()}
        >
          <Icon d={icons.layout} />
          <span className="toolbar-label">{layingOut ? 'Ordenando…' : 'Autolayout'}</span>
          <span className="keys">
            <kbd>{isMac ? '⌥' : 'Alt'}</kbd>
            <kbd>L</kbd>
          </span>
        </button>
      )}
    </div>
  )
}
