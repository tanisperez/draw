import { describe, expect, it } from 'vitest'
import { exportDrawio, exportMermaid, importDrawio, parseDiagram, sampleDiagram } from './index.ts'

function sample() {
  const result = parseDiagram(sampleDiagram)
  if (!result.ok) throw new Error('sample must be valid')
  return result.diagram
}

describe('exportDrawio', () => {
  it('round-trips structure through the importer', async () => {
    const { diagram, report } = await importDrawio(exportDrawio(sample()), 'pedidos.drawio')
    expect(report.converted).toBe(6)
    expect(report.skippedEdges).toBe(0)
    expect(diagram.nodes.find((n) => n.label?.startsWith('Pedidos'))?.in).toBe('shop-api')
    expect(diagram.nodes.find((n) => n.label?.startsWith('PostgreSQL'))?.type).toBe('data.database')
    expect(diagram.edges).toHaveLength(4)
    expect(diagram.edges.find((e) => e.label === 'SQL')).toMatchObject({ both: true })
    expect(diagram.edges.find((e) => e.label === 'pedido.creado')).toMatchObject({ style: 'dashed' })
  })
})

describe('exportMermaid', () => {
  it('writes a flowchart with subgraphs, shapes and styled links', () => {
    const text = exportMermaid(sample())
    expect(text).toContain('flowchart LR')
    expect(text).toContain('subgraph shop_api["shop-api"]')
    expect(text).toContain('postgres[("PostgreSQL<br/><small>StatefulSet</small>")]')
    expect(text).toContain('pedidos <-->|"SQL"| postgres')
    expect(text).toContain('pedidos -.->|"pedido.creado"| kafka')
    expect(text).toContain('linkStyle 2 stroke:#1d8657')
  })
})
