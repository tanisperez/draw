import { describe, expect, it } from 'vitest'
import { importDrawio, isDrawio, parseDiagram, serializeDiagram } from './index.ts'

const model = `<mxGraphModel><root>
  <mxCell id="0"/><mxCell id="1" parent="0"/>
  <mxCell id="ns" value="shop-api" style="swimlane;dashed=1;" vertex="1" parent="1"><mxGeometry x="200" y="100" width="300" height="200" as="geometry"/></mxCell>
  <mxCell id="api" value="API &lt;br&gt;Gateway" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="0" y="140" width="120" height="60" as="geometry"/></mxCell>
  <mxCell id="orders" value="Orders" style="rounded=1;whiteSpace=wrap;" vertex="1" parent="ns"><mxGeometry x="40" y="60" width="120" height="60" as="geometry"/></mxCell>
  <mxCell id="db" value="DB" style="shape=cylinder3;whiteSpace=wrap;" vertex="1" parent="1"><mxGeometry x="600" y="100" width="80" height="100" as="geometry"/></mxCell>
  <mxCell id="pod" value="" style="shape=mxgraph.kubernetes.icon;prIcon=pod" vertex="1" parent="1"><mxGeometry x="600" y="300" width="50" height="48" as="geometry"/></mxCell>
  <mxCell id="img" style="shape=image;image=data:x" vertex="1" parent="1"><mxGeometry x="0" y="0" width="10" height="10" as="geometry"/></mxCell>
  <mxCell id="e1" style="edgeStyle=orthogonalEdgeStyle;" edge="1" parent="1" source="api" target="orders"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e2" value="SQL" style="startArrow=classic;endArrow=classic;" edge="1" parent="1" source="orders" target="db"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e3" style="dashed=1;" edge="1" parent="1" source="orders" target="pod"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e4" edge="1" parent="1" source="orders"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="l3" value="pedido.creado" style="edgeLabel;" vertex="1" connectable="0" parent="e3"><mxGeometry relative="1" as="geometry"/></mxCell>
</root></mxGraphModel>`

async function compress(xml: string): Promise<string> {
  const stream = new Blob([encodeURIComponent(xml)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  return btoa(String.fromCharCode(...bytes))
}

describe('importDrawio', () => {
  it('maps shapes, nesting and edges', async () => {
    const { diagram, report } = await importDrawio(`<mxfile><diagram name="A">${model}</diagram><diagram name="B"></diagram></mxfile>`, 'tienda.drawio')
    expect(diagram.title).toBe('tienda')
    expect(diagram.nodes.map((n) => [n.id, n.type, n.in])).toEqual([
      ['shop-api', 'k8s.namespace', undefined],
      ['api-gateway', 'app.microservice', undefined],
      ['orders', 'app.microservice', 'shop-api'],
      ['db', 'data.database', undefined],
      ['pod', 'k8s.pod', undefined],
    ])
    expect(diagram.nodes[1]).toMatchObject({ label: 'API Gateway', x: 40, y: 80 })
    expect(diagram.nodes[2]).toMatchObject({ x: 40, y: 60 })
    expect(diagram.edges).toEqual([
      { from: 'api-gateway', to: 'orders', kind: 'sync' },
      { from: 'orders', to: 'db', kind: 'data', both: true, label: 'SQL' },
      { from: 'orders', to: 'pod', kind: 'event', style: 'dashed', label: 'pedido.creado' },
    ])
    expect(report).toMatchObject({ pages: 2, converted: 5, containers: 1, images: 1, skippedEdges: 1, unmapped: 0 })
    expect(parseDiagram(serializeDiagram(diagram)).ok).toBe(true)
  })

  it('reads compressed pages', async () => {
    const { diagram } = await importDrawio(`<mxfile><diagram id="x" name="P">${await compress(model)}</diagram></mxfile>`)
    expect(diagram.nodes).toHaveLength(5)
    expect(diagram.edges).toHaveLength(3)
  })

  it('recognizes draw.io text', () => {
    expect(isDrawio('<?xml version="1.0"?>\n<mxfile host="x">')).toBe(true)
    expect(isDrawio('pianta: 1')).toBe(false)
  })
})
