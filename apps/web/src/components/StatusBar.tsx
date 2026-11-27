import { useViewport } from '@xyflow/react'

export function StatusBar() {
  const { zoom } = useViewport()
  return (
    <footer className="statusbar">
      <span className="segmented" role="group" aria-label="Vista">
        <button type="button" className="is-active">
          Vista general
        </button>
      </span>
      <span className="statusbar-spacer" />
      <span>Cuadrícula 8 px</span>
      <span>{Math.round(zoom * 100)} %</span>
    </footer>
  )
}
