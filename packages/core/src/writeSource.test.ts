import { describe, expect, it } from 'vitest'
import { addNode, parseDiagram, removeNodes, sampleDiagram, serializeDiagram, updateEdge, updateNode, writeDiagram, type Diagram } from './index.ts'

const commented = `# Arquitectura de pedidos
draw: 1
title: pedidos

nodes:
  # Entrada
  - id: gateway
    type: net.gateway
    label: API Gateway # público
    x: 0
    y: 0

  # Servicios
  - id: pedidos
    type: app.microservice
    label: Pedidos
    x: 280
    y: 0
edges:
  - from: gateway
    to: pedidos # síncrono
    kind: sync
`

function parse(source: string): Diagram {
  const result = parseDiagram(source)
  if (!result.ok) throw new Error(result.issues.map((i) => i.message).join())
  return result.diagram
}

describe('writeDiagram', () => {
  it('keeps comments and blank lines when a value changes', () => {
    const next = updateNode(parse(commented), 'pedidos', { x: 320, sub: 'orders-svc' })
    const out = writeDiagram(commented, next)
    expect(out).toContain('# Arquitectura de pedidos')
    expect(out).toContain('label: API Gateway # público')
    expect(out).toContain('  # Servicios\n  - id: pedidos')
    expect(out).toContain('to: pedidos # síncrono')
    // New keys land in their canonical place.
    expect(out).toContain('label: Pedidos\n    sub: orders-svc\n    x: 320')
    expect(parse(out)).toEqual(next)
  })

  it('adds and removes items without touching the others', () => {
    const d = parse(commented)
    const next = updateEdge(addNode(removeNodes(d, ['pedidos']), { id: 'db', type: 'data.database', x: 0, y: 200 }), 0, {})
    const out = writeDiagram(commented, next)
    expect(out).not.toContain('Servicios')
    expect(out).toContain('label: API Gateway # público')
    expect(out).toContain('- id: db')
    expect(parse(out)).toEqual(next)
  })

  it('is the plain serialization for text without comments', () => {
    const d = parse(sampleDiagram)
    expect(writeDiagram(serializeDiagram(d), d)).toBe(serializeDiagram(d))
  })

  it('turns an empty inline list into a block list when it gets items', () => {
    const empty = 'draw: 1\ntitle: nuevo # mi diagrama\nnodes: []\nedges: []\n'
    const next = addNode(parse(empty), { id: 'api', type: 'app.api', x: 0, y: 0 })
    const out = writeDiagram(empty, next)
    expect(out).toContain('title: nuevo # mi diagrama')
    expect(out).toContain('nodes:\n  - id: api')
    expect(parse(out)).toEqual(next)
  })

  it('starts over when the old text cannot be read', () => {
    const d = parse(sampleDiagram)
    expect(writeDiagram('nodes: [', d)).toBe(serializeDiagram(d))
  })
})
