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

  it('reports unknown references with their line', () => {
    const source = 'pianta: 1\nnodes:\n  - id: a\n    type: app.microservice\nedges:\n  - from: a\n    to: missing\n'
    const result = parseDiagram(source)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues).toEqual([{ message: 'unknown node "missing"', path: ['edges', 0, 'to'], line: 7 }])
  })

  it('points a missing key at the item that lacks it', () => {
    const source = 'pianta: 1\nnodes:\n  - id: a\n    type: app.microservice\nedges:\n  - from: a\n'
    const result = parseDiagram(source)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues[0]).toMatchObject({ path: ['edges', 0, 'to'], line: 6 })
  })

  it('reports YAML syntax errors', () => {
    const result = parseDiagram('pianta: 1\nnodes: [\n')
    expect(result.ok).toBe(false)
  })
})
