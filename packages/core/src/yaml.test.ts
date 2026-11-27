import { describe, expect, it } from 'vitest'
import { parseDiagram, sampleDiagram, serializeDiagram } from './index.ts'

describe('parseDiagram', () => {
  it('parses the sample diagram', () => {
    const result = parseDiagram(sampleDiagram)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.diagram.nodes).toHaveLength(6)
    expect(result.diagram.edges).toHaveLength(4)
  })

  it('round-trips through serializeDiagram', () => {
    const first = parseDiagram(sampleDiagram)
    if (!first.ok) throw new Error('sample must be valid')
    const second = parseDiagram(serializeDiagram(first.diagram))
    expect(second).toEqual(first)
  })

  it('writes keys in a stable order', () => {
    const text = serializeDiagram({ draw: 1, nodes: [{ y: 2, x: 1, in: 'c', type: 't', id: 'a' }], edges: [] })
    expect(text).toBe('draw: 1\nnodes:\n  - id: a\n    type: t\n    in: c\n    x: 1\n    y: 2\nedges: []\n')
  })

  it('reports unknown references with their line', () => {
    const source = 'draw: 1\nnodes:\n  - id: a\n    type: app.microservice\nedges:\n  - from: a\n    to: missing\n'
    const result = parseDiagram(source)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues).toEqual([{ message: 'unknown node "missing"', code: 'schema', path: ['edges', 0, 'to'], line: 7 }])
  })

  it('points a missing key at the item that lacks it', () => {
    const source = 'draw: 1\nnodes:\n  - id: a\n    type: app.microservice\nedges:\n  - from: a\n'
    const result = parseDiagram(source)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues[0]).toMatchObject({ path: ['edges', 0, 'to'], line: 6 })
  })

  it('keeps presentation steps and checks their ids', () => {
    const withSteps = sampleDiagram + 'steps:\n  - title: Entrada\n    text: El cliente llega al gateway\n    focus: [gateway, pedidos]\n'
    const result = parseDiagram(withSteps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(serializeDiagram(result.diagram)).toContain('steps:\n  - title: Entrada\n    text: El cliente llega al gateway\n    focus:\n      - gateway')
    expect(parseDiagram(withSteps.replace('[gateway, pedidos]', '[ghost]')).ok).toBe(false)
  })

  it('reads files from before the rename to Draw', () => {
    const legacy = sampleDiagram.replace(/^draw: 1/, 'pianta: 1')
    const result = parseDiagram(legacy)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(serializeDiagram(result.diagram).startsWith('draw: 1\n')).toBe(true)
  })

  it('reports YAML syntax errors', () => {
    const result = parseDiagram('draw: 1\nnodes: [\n')
    expect(result.ok).toBe(false)
  })
})
