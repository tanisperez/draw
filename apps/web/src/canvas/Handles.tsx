import { Handle, Position } from '@xyflow/react'

const SIDES = [
  ['top', Position.Top],
  ['right', Position.Right],
  ['bottom', Position.Bottom],
  ['left', Position.Left],
] as const

/**
 * One connection point per side. The canvas uses loose connections, so any
 * point can start or end an edge; existing edges pick their sides from core.
 */
export function Handles() {
  return (
    <>
      {SIDES.map(([side, position]) => (
        <Handle key={side} id={side} type="source" position={position} className="draw-handle" />
      ))}
    </>
  )
}
