import { describe, expect, it } from 'vitest'
import { describeDiff, diffDiagrams, parseDiagram, sampleDiagram } from './index.ts'

function sample() {
  const result = parseDiagram(sampleDiagram)
  if (!result.ok) throw new Error('sample must be valid')
  return result.diagram
}

describe('diffDiagrams', () => {
  it('finds added, removed and changed nodes and edges', () => {
    const before = sample()
    const after = {
      ...before,
      nodes: [...before.nodes.filter((n) => n.id !== 'pagos').map((n) => (n.id === 'kafka' ? { ...n, sub: '5 brokers', x: 999 } : n)), { id: 'redis', type: 'data.cache', label: 'Redis' }],
      edges: [...before.edges.filter((e) => e.to !== 'pagos'), { from: 'pedidos', to: 'redis' }],
    }
    const diff = diffDiagrams(before, after)
    expect(diff.added.map((n) => n.id)).toEqual(['redis'])
    expect(diff.removed.map((n) => n.id)).toEqual(['pagos'])
    expect(diff.changed.map((n) => n.id)).toEqual(['kafka'])
    expect([diff.addedEdges, diff.removedEdges]).toEqual([1, 1])
    expect(describeDiff(diff)).toBe('Añadido Redis · Quitado Pagos')
  })

  it('treats moves as style changes', () => {
    const before = sample()
    const after = { ...before, nodes: before.nodes.map((n) => ({ ...n, x: (n.x ?? 0) + 8 })) }
    expect(describeDiff(diffDiagrams(before, after))).toBe('Posiciones y estilo')
  })
})
