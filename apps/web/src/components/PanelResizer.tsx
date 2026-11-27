import { useState, type KeyboardEvent, type PointerEvent } from 'react'

interface Props {
  /** Which edge of the canvas the panel sits on; dragging towards the canvas makes it wider. */
  side: 'left' | 'right'
  label: string
  width: number
  range: { min: number; max: number; initial: number }
  /** `persist` is false while dragging and true when the drag ends. */
  onResize: (width: number, persist?: boolean) => void
}

/** Drag handle on a side panel's inner edge. Arrow keys resize it too; double click resets it. */
export function PanelResizer({ side, label, width, range, onResize }: Props) {
  const [dragging, setDragging] = useState(false)
  const sign = side === 'left' ? 1 : -1

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    const startX = event.clientX
    const target = event.currentTarget
    setDragging(true)
    target.setPointerCapture(event.pointerId)
    const move = (e: globalThis.PointerEvent) => onResize(width + sign * (e.clientX - startX), false)
    const up = (e: globalThis.PointerEvent) => {
      onResize(width + sign * (e.clientX - startX))
      setDragging(false)
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const grow = (event.key === 'ArrowRight') === (side === 'left')
    onResize(width + (grow ? 16 : -16))
  }

  return (
    <button
      type="button"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={range.min}
      aria-valuemax={range.max}
      aria-valuenow={width}
      title="Arrastra para cambiar el ancho; doble clic para restaurarlo"
      className={`panel-resizer resizer-${side} ${dragging ? 'is-dragging' : ''}`}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => onResize(range.initial)}
    />
  )
}
