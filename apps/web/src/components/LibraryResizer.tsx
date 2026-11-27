import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { LIBRARY_WIDTH, setLibraryWidth, useUi } from '../ui.ts'

/** Drag handle on the library's right edge. Arrow keys resize it too; double click resets it. */
export function LibraryResizer() {
  const width = useUi((s) => s.libraryWidth)
  const [dragging, setDragging] = useState(false)

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    const startX = event.clientX
    const startWidth = width
    setDragging(true)
    event.currentTarget.setPointerCapture(event.pointerId)
    const target = event.currentTarget
    const move = (e: globalThis.PointerEvent) => setLibraryWidth(startWidth + e.clientX - startX, false)
    const up = (e: globalThis.PointerEvent) => {
      setLibraryWidth(startWidth + e.clientX - startX)
      setDragging(false)
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') setLibraryWidth(width - 16)
    else if (event.key === 'ArrowRight') setLibraryWidth(width + 16)
    else return
    event.preventDefault()
  }

  return (
    <button
      type="button"
      role="separator"
      aria-orientation="vertical"
      aria-label="Ancho de la biblioteca"
      aria-valuemin={LIBRARY_WIDTH.min}
      aria-valuemax={LIBRARY_WIDTH.max}
      aria-valuenow={width}
      title="Arrastra para cambiar el ancho; doble clic para restaurarlo"
      className={dragging ? 'library-resizer is-dragging' : 'library-resizer'}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => setLibraryWidth(LIBRARY_WIDTH.initial)}
    />
  )
}
