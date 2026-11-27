import { useEffect } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { Canvas } from './canvas/Canvas.tsx'
import { useEditor } from './store.ts'
import { useUi } from './ui.ts'
import { Icon } from './components/Icon.tsx'
import { icons } from './components/icons.ts'

/**
 * Presentation mode from the "Modo presentación" part of the design: one step
 * at a time, the elements in focus framed and the rest faded.
 */
export function Presenter() {
  const index = useUi((s) => s.presenting)
  const diagram = useEditor((s) => s.diagram)
  const steps = diagram.steps && diagram.steps.length > 0 ? diagram.steps : [{ title: diagram.title ?? 'Diagrama', focus: [] as string[] }]
  const step = index === null ? undefined : steps[Math.min(index, steps.length - 1)]

  useEffect(() => {
    if (index === null) return
    const onKey = (event: KeyboardEvent) => {
      const go = (to: number) => useUi.setState({ presenting: Math.max(0, Math.min(steps.length - 1, to)) })
      if (event.key === 'Escape') useUi.setState({ presenting: null })
      else if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(event.key)) go(index + 1)
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(event.key)) go(index - 1)
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    // Capture, so the editor shortcuts underneath never see these keys.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [index, steps.length])

  if (index === null || !step) return null
  const go = (to: number) => useUi.setState({ presenting: Math.max(0, Math.min(steps.length - 1, to)) })
  return (
    <div className="presenter" role="dialog" aria-modal="true" aria-label="Presentación">
      <ReactFlowProvider>
        <div className="presenter-canvas">
          <Canvas readOnly focus={step.focus} />
        </div>
      </ReactFlowProvider>
      <div className="presenter-caption">
        <span className="presenter-count">
          {Math.min(index, steps.length - 1) + 1} de {steps.length}
        </span>
        <strong>{step.title}</strong>
        {'text' in step && step.text && <p>{step.text}</p>}
      </div>
      <div className="presenter-controls">
        <button type="button" className="icon-button" aria-label="Paso anterior" disabled={index === 0} onClick={() => go(index - 1)}>
          <Icon d={icons.arrowLeft} />
        </button>
        <button type="button" className="icon-button" aria-label="Paso siguiente" disabled={index >= steps.length - 1} onClick={() => go(index + 1)}>
          <Icon d={icons.arrowRight} />
        </button>
        <button type="button" className="presenter-exit" onClick={() => useUi.setState({ presenting: null })}>
          <kbd>Esc</kbd> salir
        </button>
      </div>
    </div>
  )
}
