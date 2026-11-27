import { describe, expect, it } from 'vitest'
import { edgeGeometry, extractEmbeddedSource, lightPaint, parseDiagram, renderSvg, sampleDiagram } from './index.ts'

function sample() {
  const result = parseDiagram(sampleDiagram)
  if (!result.ok) throw new Error('sample must be valid')
  return result.diagram
}

describe('renderSvg', () => {
  it('renders every node label and edge label', () => {
    const svg = renderSvg(sample(), { paint: lightPaint })
    for (const text of ['API Gateway', 'Pedidos', 'payments-svc', 'shop-api', 'SQL', 'pedido.creado']) expect(svg).toContain(text)
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
  })

  it('sizes the document to the diagram plus padding', () => {
    // Sample spans x 0..1072 and y 40..380.
    const svg = renderSvg(sample(), { paint: lightPaint, padding: 10 })
    expect(svg).toContain('width="1092" height="360"')
  })

  it('escapes text', () => {
    const d = { draw: 1 as const, nodes: [{ id: 'a', type: 'x', label: 'A <b> & "c"' }], edges: [] }
    expect(renderSvg(d, { paint: lightPaint })).toContain('A &lt;b&gt; &amp; &quot;c&quot;')
  })

  it('embeds the source and reads it back, even with CDATA terminators', () => {
    const source = sampleDiagram + '# odd ]]> text\n'
    const svg = renderSvg(sample(), { paint: lightPaint, embedSource: source })
    expect(extractEmbeddedSource(svg)).toBe(source)
    expect(extractEmbeddedSource('<svg></svg>')).toBeUndefined()
    expect(extractEmbeddedSource('<svg><metadata id="pianta-source"><![CDATA[x: 1]]></metadata></svg>')).toBe('x: 1')
  })
})

describe('selection export', () => {
  it('includes the contents of a selected container', () => {
    const svg = renderSvg(sample(), { paint: lightPaint, only: new Set(['shop-api']) })
    expect(svg).toContain('orders-svc')
    expect(svg).toContain('payments-svc')
    expect(svg).not.toContain('PostgreSQL')
  })
})

describe('legend', () => {
  it('lists the meanings used, with counts, below the diagram', () => {
    const plain = renderSvg(sample(), { paint: lightPaint, padding: 10 })
    const svg = renderSvg(sample(), { paint: lightPaint, padding: 10, legend: 'bottom-left' })
    expect(plain).not.toContain('CONEXIONES')
    expect(svg).toContain('CONEXIONES')
    for (const label of ['Síncrona', 'Datos', 'Eventos']) expect(svg).toContain(label)
    // 3 rows: 30 + 3 * 22 + 8 = 104 px, plus a 24 px gap.
    expect(svg).toContain('width="1092" height="488"')
  })
})

describe('edgeGeometry', () => {
  it('routes forward edges with one vertical segment halfway', () => {
    const g = edgeGeometry('orthogonal', { x: 0, y: 0 }, { x: 100, y: 50 })
    expect(g.label).toEqual({ x: 50, y: 25 })
    expect(g.path.startsWith('M 0 0 L 40 0 Q 50 0 50 10')).toBe(true)
  })

  it('routes backward edges around', () => {
    const g = edgeGeometry('orthogonal', { x: 100, y: 0 }, { x: 0, y: 100 })
    expect(g.path).toContain('120')
    expect(g.path).toContain('-20')
  })
})
