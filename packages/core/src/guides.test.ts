import { describe, expect, it } from 'vitest'
import { snapToGuides } from './index.ts'

const gateway = { x: 0, y: 100, w: 120, h: 48 }
const pagos = { x: 200, y: 240, w: 120, h: 48 }

describe('snapToGuides', () => {
  it('snaps a top edge and a left edge within the threshold', () => {
    const snap = snapToGuides({ x: 204, y: 103, w: 120, h: 48 }, [gateway, pagos], 6)
    expect(snap.dx).toBe(-4)
    expect(snap.dy).toBe(-3)
    const vertical = snap.guides.find((g) => g.axis === 'x')!
    expect(vertical).toMatchObject({ at: 200, center: false })
    // Spans from the moved box down to Pagos, with the overhang.
    expect([vertical.from, vertical.to]).toEqual([84, 304])
    expect(snap.guides.find((g) => g.axis === 'y')).toMatchObject({ at: 100, center: false })
  })

  it('leaves the box alone when nothing is close', () => {
    expect(snapToGuides({ x: 500, y: 500, w: 50, h: 50 }, [gateway, pagos], 6)).toEqual({ dx: 0, dy: 0, guides: [] })
  })

  it('marks center alignments and prefers the closest line', () => {
    const snap = snapToGuides({ x: 32, y: 300, w: 60, h: 40 }, [gateway], 6, { y: [] })
    // Center 62 is 2 away from the gateway's center 60; its left edge 32 is far from 0.
    expect(snap).toMatchObject({ dx: -2, dy: 0 })
    expect(snap.guides).toEqual([expect.objectContaining({ axis: 'x', at: 60, center: true })])
  })

  it('prefers an edge over a center at the same distance', () => {
    // Left edge 123 is 3 from the gateway's right edge 120; the center 183 is 3 from the other box's center 186.
    const snap = snapToGuides({ x: 123, y: 400, w: 120, h: 40 }, [gateway, { x: 166, y: 0, w: 40, h: 10 }], 6, { y: [] })
    expect(snap.dx).toBe(-3)
    expect(snap.guides[0].center).toBe(false)
  })

  it('only snaps the lines a resize moves', () => {
    const snap = snapToGuides({ x: 0, y: 240, w: 197, h: 48 }, [pagos], 6, { x: ['end'], y: [] })
    expect(snap.dx).toBe(3)
    expect(snap.guides).toHaveLength(1)
  })
})
