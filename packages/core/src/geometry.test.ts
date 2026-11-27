import { describe, expect, it } from 'vitest'
import { absoluteBox, containerAt, isHidden, lightPaint, parseDiagram, renderSvg, reparent, sampleDiagram, visibleEdges, type Diagram } from './index.ts'

function sample(): Diagram {
  const result = parseDiagram(sampleDiagram)
  if (!result.ok) throw new Error('sample must be valid')
  return result.diagram
}

describe('geometry', () => {
  it('adds the container offset to nested nodes', () => {
    expect(absoluteBox(sample(), 'pedidos')).toEqual({ x: 320, y: 96, w: 192, h: 64 })
  })

  it('finds the container under a point', () => {
    expect(containerAt(sample(), { x: 300, y: 60 })).toBe('shop-api')
    expect(containerAt(sample(), { x: 10, y: 10 })).toBeUndefined()
    expect(containerAt(sample(), { x: 300, y: 60 }, new Set(['shop-api']))).toBeUndefined()
  })

  it('keeps the on-screen position when nesting and un-nesting', () => {
    const out = reparent(sample(), 'pedidos', undefined)
    expect(out.nodes.find((n) => n.id === 'pedidos')).toMatchObject({ x: 320, y: 96 })
    expect(out.nodes.find((n) => n.id === 'pedidos')!.in).toBeUndefined()
    const back = reparent(out, 'pedidos', 'shop-api')
    expect(back.nodes.find((n) => n.id === 'pedidos')).toMatchObject({ x: 40, y: 56, in: 'shop-api' })
  })
})

describe('collapsed containers', () => {
  const collapsed = (): Diagram => {
    const d = sample()
    return { ...d, nodes: d.nodes.map((n) => (n.id === 'shop-api' ? { ...n, collapsed: true } : n)) }
  }

  it('hides the contents and shows the container as a card', () => {
    const d = collapsed()
    expect(isHidden(d, 'pedidos')).toBe(true)
    expect(isHidden(d, 'shop-api')).toBe(false)
    expect(absoluteBox(d, 'shop-api')).toMatchObject({ w: 240, h: 64 })
    expect(containerAt(d, { x: 300, y: 60 })).toBeUndefined()
  })

  it('moves edge ends to the container and merges repeats', () => {
    const d = collapsed()
    expect(visibleEdges(d).map((e) => `${e.from}>${e.to}`)).toEqual(['gateway>shop-api', 'shop-api>postgres', 'shop-api>kafka'])
  })

  it('renders the summary instead of the contents', () => {
    const svg = renderSvg(collapsed(), { paint: lightPaint })
    expect(svg).toContain('2 · 4 enlaces')
    expect(svg).not.toContain('orders-svc')
  })
})
