import type { Box } from './geometry.ts'

/** A line of a box along one axis: its start (left or top), center or end (right or bottom). */
export type GuideLine = 'start' | 'center' | 'end'

/** An alignment guide: a vertical line (`axis: 'x'`) at x = `at`, or a horizontal one at y = `at`, spanning `from`..`to`. */
export interface Guide {
  axis: 'x' | 'y'
  at: number
  from: number
  to: number
  /** True when the boxes line up by their centers, drawn dashed. */
  center: boolean
}

export interface GuideSnap {
  dx: number
  dy: number
  guides: Guide[]
}

/** How far past the aligned boxes a guide reaches, in diagram units. */
const OVERHANG = 16
const LINES: GuideLine[] = ['start', 'center', 'end']

function line(box: Box, axis: 'x' | 'y', which: GuideLine): number {
  const start = axis === 'x' ? box.x : box.y
  const size = axis === 'x' ? box.w : box.h
  return which === 'start' ? start : which === 'center' ? start + size / 2 : start + size
}

/**
 * Finds how far to shift a moving box so one of its lines meets a line of
 * another box, within `threshold` (diagram units), on each axis independently.
 * The closest match wins; on a tie an edge beats a center. `lines` limits which
 * lines of the moving box may snap, as when a resize handle moves one edge.
 */
export function snapToGuides(moving: Box, others: Box[], threshold: number, lines: { x?: GuideLine[]; y?: GuideLine[] } = {}): GuideSnap {
  const result: GuideSnap = { dx: 0, dy: 0, guides: [] }
  const found: { axis: 'x' | 'y'; at: number; center: boolean }[] = []
  for (const axis of ['x', 'y'] as const) {
    const allowed = lines[axis] ?? LINES
    let best: { shift: number; at: number; center: boolean } | undefined
    for (const which of allowed) {
      const mine = line(moving, axis, which)
      for (const other of others) {
        for (const theirs of LINES) {
          const shift = line(other, axis, theirs) - mine
          if (Math.abs(shift) > threshold) continue
          const center = which === 'center' || theirs === 'center'
          if (!best || Math.abs(shift) < Math.abs(best.shift) - 1e-6 || (Math.abs(Math.abs(shift) - Math.abs(best.shift)) < 1e-6 && best.center && !center)) {
            best = { shift, at: mine + shift, center }
          }
        }
      }
    }
    if (!best) continue
    if (axis === 'x') result.dx = best.shift
    else result.dy = best.shift
    found.push({ axis, at: best.at, center: best.center })
  }
  // Each guide spans the moved box, once both shifts apply, and every box with a line on it.
  const placed = { ...moving, x: moving.x + result.dx, y: moving.y + result.dy }
  for (const { axis, at, center } of found) {
    const aligned = [placed, ...others.filter((o) => LINES.some((l) => Math.abs(line(o, axis, l) - at) < 0.5))]
    const cross = axis === 'x' ? 'y' : 'x'
    const from = Math.min(...aligned.map((b) => line(b, cross, 'start'))) - OVERHANG
    const to = Math.max(...aligned.map((b) => line(b, cross, 'end'))) + OVERHANG
    result.guides.push({ axis, at, from, to, center })
  }
  return result
}
