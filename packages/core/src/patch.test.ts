import { describe, expect, it } from 'vitest'
import { applyPatch, lintDiagram, parseDiagram, sampleDiagram } from './index.ts'

function sample() {
  const result = parseDiagram(sampleDiagram)
  if (!result.ok) throw new Error('sample must be valid')
  return result.diagram
}

describe('applyPatch', () => {
  it('applies node and edge operations in order', () => {
    const result = applyPatch(sample(), [
      { op: 'add_node', node: { id: 'redis', type: 'data.cache', label: 'Redis', x: 880, y: 480 } },
      { op: 'add_edge', edge: { from: 'pedidos', to: 'redis', kind: 'data' } },
      { op: 'update_edge', edge: { from: 'pedidos', to: 'kafka' }, set: { anim: 'flow' } },
      { op: 'update_node', id: 'pagos', set: { sub: 'payments-v2' } },
      { op: 'remove_edge', edge: { from: 'gateway', to: 'pagos' } },
    ])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.diagram.nodes.at(-1)?.id).toBe('redis')
    expect(result.diagram.edges.find((e) => e.to === 'kafka')?.anim).toBe('flow')
    expect(result.diagram.edges.some((e) => e.from === 'gateway' && e.to === 'pagos')).toBe(false)
  })

  it('rejects unknown references and invalid results', () => {
    expect(applyPatch(sample(), [{ op: 'remove_node', id: 'nope' }])).toEqual({ ok: false, error: 'operation 1 (remove_node): unknown node "nope"' })
    const dangling = applyPatch(sample(), [{ op: 'add_edge', edge: { from: 'pedidos', to: 'ghost' } }])
    expect(dangling.ok).toBe(false)
  })
})

describe('lintDiagram', () => {
  it('warns about loose components and repeated edges', () => {
    const d = sample()
    const warnings = lintDiagram({ ...d, nodes: [...d.nodes, { id: 'lonely', type: 'app.api' }], edges: [...d.edges, d.edges[0]] })
    expect(warnings.map((w) => w.message)).toEqual(['"lonely" has no connections', 'edge gateway -> pedidos is repeated'])
  })
})
