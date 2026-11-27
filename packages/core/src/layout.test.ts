import { describe, expect, it } from 'vitest'
import ELK from 'elkjs/lib/elk.bundled.js'
import { absoluteBox, applyLayout, parseDiagram, sampleDiagram, toLayoutGraph, type Diagram } from './index.ts'

function sample(): Diagram {
  const result = parseDiagram(sampleDiagram)
  if (!result.ok) throw new Error('sample must be valid')
  return result.diagram
}

const overlaps = (d: Diagram, a: string, b: string) => {
  const p = absoluteBox(d, a)!
  const q = absoluteBox(d, b)!
  return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h
}

describe('layout', () => {
  it('nests containers and keeps only edges between included nodes', () => {
    const graph = toLayoutGraph(sample())
    expect(graph.children!.map((c) => c.id)).toEqual(['shop-api', 'gateway', 'postgres', 'kafka'])
    expect(graph.children![0].children!.map((c) => c.id)).toEqual(['pedidos', 'pagos'])
    expect(graph.edges).toHaveLength(4)
    expect(toLayoutGraph(sample(), 'shop-api').edges).toHaveLength(0)
  })

  it('places every node left to right without overlaps', async () => {
    const d = sample()
    const result = await new ELK().layout(toLayoutGraph(d) as never)
    const out = applyLayout(d, result as never)
    expect(absoluteBox(out, 'gateway')!.x).toBeLessThan(absoluteBox(out, 'pedidos')!.x)
    expect(absoluteBox(out, 'pedidos')!.x).toBeLessThan(absoluteBox(out, 'postgres')!.x)
    for (const [a, b] of [['gateway', 'shop-api'], ['postgres', 'kafka'], ['pedidos', 'pagos'], ['shop-api', 'postgres']]) {
      expect(overlaps(out, a, b)).toBe(false)
    }
    // Children stay inside their container.
    const ns = absoluteBox(out, 'shop-api')!
    const child = absoluteBox(out, 'pagos')!
    expect(child.x >= ns.x && child.y >= ns.y && child.x + child.w <= ns.x + ns.w && child.y + child.h <= ns.y + ns.h).toBe(true)
  })

  it('arranges only the contents of a container and fits the container to them', async () => {
    const d = sample()
    const result = await new ELK().layout(toLayoutGraph(d, 'shop-api') as never)
    const out = applyLayout(d, result as never, 'shop-api')
    // Nodes outside keep their place, and so does the container.
    for (const id of ['gateway', 'postgres', 'kafka']) expect(out.nodes.find((n) => n.id === id)).toEqual(d.nodes.find((n) => n.id === id))
    expect(absoluteBox(out, 'shop-api')).toMatchObject({ x: 280, y: 40 })
    const ns = absoluteBox(out, 'shop-api')!
    for (const id of ['pedidos', 'pagos']) {
      const c = absoluteBox(out, id)!
      expect(c.x >= ns.x && c.y >= ns.y && c.x + c.w <= ns.x + ns.w && c.y + c.h <= ns.y + ns.h).toBe(true)
    }
    expect(overlaps(out, 'pedidos', 'pagos')).toBe(false)
    expect(ns.w % 8).toBe(0)
  })
})
