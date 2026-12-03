import { describe, expect, it } from 'vitest'
import { parseDiagram, sampleDiagram, withDescendants } from '@draw/core'
import { toFlowEdges, toFlowNodes } from './toFlow.ts'

const parsed = parseDiagram(sampleDiagram)
if (!parsed.ok) throw new Error('sample must be valid')
const diagram = parsed.diagram
const none = { nodes: [], edges: [] }

describe('presentation focus', () => {
  // The presenter focuses a container with everything nested in it (GitHub #43).
  const focus = withDescendants(diagram, ['shop-api', 'gateway'])

  it('keeps the nodes inside a focused container lit', () => {
    const dimmed = toFlowNodes(diagram, none, 'all', focus).filter((n) => n.className === 'is-dimmed').map((n) => n.id)
    expect(dimmed.sort()).toEqual(['kafka', 'postgres'])
  })

  it('flags dimmed edges in their data, so their labels fade too', () => {
    for (const edge of toFlowEdges(diagram, none, 'all', focus)) expect(edge.data!.dimmed).toBe(edge.className === 'is-dimmed')
    const lit = toFlowEdges(diagram, none, 'all', focus).filter((e) => !e.data!.dimmed).map((e) => `${e.source}>${e.target}`)
    expect(lit.sort()).toEqual(['gateway>pagos', 'gateway>pedidos'])
  })
})
