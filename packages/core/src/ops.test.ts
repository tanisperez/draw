import { describe, expect, it } from 'vitest'
import { addEdge, parseDiagram, removeNodes, sampleDiagram, uniqueId, updateEdge, updateNode, type Diagram } from './index.ts'

function sample(): Diagram {
  const result = parseDiagram(sampleDiagram)
  if (!result.ok) throw new Error('sample must be valid')
  return result.diagram
}

describe('ops', () => {
  it('creates unique ids from a base name', () => {
    const d = sample()
    expect(uniqueId(d, 'Nuevo pod')).toBe('nuevo-pod')
    expect(uniqueId(d, 'kafka')).toBe('kafka-2')
  })

  it('removes a container with its children and their edges', () => {
    const d = removeNodes(sample(), ['shop-api'])
    expect(d.nodes.map((n) => n.id)).toEqual(['gateway', 'postgres', 'kafka'])
    expect(d.edges).toEqual([])
  })

  it('drops keys a patch sets to undefined', () => {
    const d = updateNode(sample(), 'pedidos', { sub: undefined })
    expect('sub' in d.nodes.find((n) => n.id === 'pedidos')!).toBe(false)
  })

  it('adds and updates edges without touching the input', () => {
    const before = sample()
    const after = updateEdge(addEdge(before, { from: 'pagos', to: 'kafka' }), 4, { kind: 'event' })
    expect(after.edges[4]).toEqual({ from: 'pagos', to: 'kafka', kind: 'event' })
    expect(before.edges).toHaveLength(4)
  })
})
