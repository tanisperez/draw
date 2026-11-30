import { describe, expect, it } from 'vitest'
import { addEdge, arrangeNodes, extractFragment, insertFragment, parseDiagram, removeNodes, sampleDiagram, uniqueId, updateEdge, updateNode, type Diagram } from './index.ts'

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
    expect(uniqueId(d, 'Caché')).toBe('cache')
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

describe('fragments', () => {
  it('copies a nested node with absolute coordinates and pastes it with a new id', () => {
    const d = sample()
    const fragment = extractFragment(d, ['pedidos'])
    expect(fragment.nodes).toEqual([{ id: 'pedidos', type: 'app.microservice', label: 'Pedidos', sub: 'orders-svc', layer: 'red', x: 320, y: 96 }])
    const { diagram, ids } = insertFragment(d, fragment, { x: 24, y: 24 })
    expect(ids).toEqual(['pedidos-2'])
    expect(diagram.nodes.at(-1)).toMatchObject({ id: 'pedidos-2', x: 344, y: 120 })
  })

  it('keeps containers, their children and inner edges together', () => {
    const d = sample()
    const fragment = extractFragment(d, ['shop-api'])
    expect(fragment.nodes.map((n) => n.id)).toEqual(['shop-api', 'pedidos', 'pagos'])
    expect(fragment.edges).toEqual([])
    const { diagram } = insertFragment(d, fragment, { x: 0, y: 400 })
    const copy = diagram.nodes.filter((n) => n.id.endsWith('-2'))
    expect(copy.map((n) => [n.id, n.in])).toEqual([['shop-api-2', undefined], ['pedidos-2', 'shop-api-2'], ['pagos-2', 'shop-api-2']])
    expect(copy[1]).toMatchObject({ x: 40, y: 56 })
  })

  it('renames edges with their nodes', () => {
    const d = sample()
    const { diagram } = insertFragment(d, extractFragment(d, ['pedidos', 'postgres']), { x: 0, y: 0 })
    expect(diagram.edges.at(-1)).toMatchObject({ from: 'pedidos-2', to: 'postgres-2', label: 'SQL' })
  })
})

describe('edge markers', () => {
  it('resolves defaults and the both shorthand', async () => {
    const { edgeMarkers } = await import('./index.ts')
    expect(edgeMarkers({ from: 'a', to: 'b' })).toEqual({ start: 'none', end: 'filled' })
    expect(edgeMarkers({ from: 'a', to: 'b', both: true, end: 'open' })).toEqual({ start: 'open', end: 'open' })
    expect(edgeMarkers({ from: 'a', to: 'b', start: 'dot', end: 'none' })).toEqual({ start: 'dot', end: 'none' })
  })
})

describe('reconnectEdge', () => {
  it('keeps the real end hidden in a collapsed container', async () => {
    const { reconnectEdge } = await import('./index.ts')
    const d = sample()
    const folded = { ...d, nodes: d.nodes.map((n) => (n.id === 'shop-api' ? { ...n, collapsed: true } : n)) }
    // On screen, edge 2 is shop-api -> postgres; the user drags its end to kafka.
    const next = reconnectEdge(folded, 2, 'shop-api', 'kafka')
    expect(next.edges[2]).toMatchObject({ from: 'pedidos', to: 'kafka' })
  })
})

describe('comments', () => {
  it('validates threads, keeps them in the YAML and drops them with their node', async () => {
    const { parseDiagram: parse, serializeDiagram: serialize, removeNodes: remove } = await import('./index.ts')
    const source = sampleDiagram + 'comments:\n  - id: c1\n    on: pagos\n    messages:\n      - author: Tanis\n        at: 2026-11-27T10:00:00Z\n        text: Falta el timeout\n'
    const parsed = parse(source)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(serialize(parsed.diagram)).toContain('comments:\n  - id: c1\n    on: pagos')
    expect(remove(parsed.diagram, ['pagos']).comments).toEqual([])
    expect(parse(source.replace('on: pagos', 'on: ghost')).ok).toBe(false)
  })

  it('arranges nodes by moving them in the drawing order', () => {
    const d = sample()
    const ids = (x: Diagram) => x.nodes.map((n) => n.id)
    expect(ids(d)).toEqual(['shop-api', 'gateway', 'pedidos', 'pagos', 'postgres', 'kafka'])
    expect(ids(arrangeNodes(d, ['pedidos'], 'front'))).toEqual(['shop-api', 'gateway', 'pagos', 'postgres', 'kafka', 'pedidos'])
    expect(ids(arrangeNodes(d, ['pedidos', 'gateway'], 'back'))).toEqual(['gateway', 'pedidos', 'shop-api', 'pagos', 'postgres', 'kafka'])
    expect(ids(arrangeNodes(d, ['pedidos'], 'forward'))).toEqual(['shop-api', 'gateway', 'pagos', 'pedidos', 'postgres', 'kafka'])
    expect(ids(arrangeNodes(d, ['pedidos', 'pagos'], 'backward'))).toEqual(['shop-api', 'pedidos', 'pagos', 'gateway', 'postgres', 'kafka'])
  })

  it('returns the same diagram when the order does not change', () => {
    const d = sample()
    expect(arrangeNodes(d, ['kafka'], 'front')).toBe(d)
    expect(arrangeNodes(d, ['shop-api'], 'backward')).toBe(d)
    expect(arrangeNodes(d, [], 'back')).toBe(d)
  })
})
