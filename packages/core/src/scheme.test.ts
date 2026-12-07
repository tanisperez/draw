import { describe, expect, it } from 'vitest'
import { catalog, darkPaint, diagramThemeCss, lightPaint, parseDiagram, renderSvg, serializeDiagram } from './index.ts'

const source = `draw: 1
theme: neon
nodes:
  - id: fs
    type: scheme.panel
    tab: almacén
    label: un solo árbol
    color: purple
    x: 0
    y: 0
  - id: shell
    type: scheme.card
    tab: shell
    label: bash · zsh · fish
    sub: busca comandos en $PATH
    color: blue
    x: 600
    y: 0
  - id: cmd
    type: scheme.command
    label: $ git push
    in: fs
    x: 20
    y: 60
  - id: home
    type: scheme.block
    label: home
    sub: tus ficheros
    border: dashed
    in: fs
    x: 20
    y: 160
  - id: rwx
    type: scheme.value
    label: rwx
    sub: dueño
    color: green
    x: 600
    y: 200
  - id: tag
    type: scheme.tag
    label: instala
    color: amber
    x: 600
    y: 320
edges:
  - from: shell
    to: rwx
    label: lee
`

function diagram() {
  const result = parseDiagram(source)
  if (!result.ok) throw new Error(JSON.stringify(result.issues))
  return result.diagram
}

describe('scheme shapes', () => {
  it('are in the library under the Esquema category', () => {
    const ids = catalog.filter((c) => c.category === 'scheme').map((c) => c.id)
    expect(ids).toEqual(['scheme.panel', 'scheme.card', 'scheme.block', 'scheme.command', 'scheme.value', 'scheme.tag'])
  })

  it('render their tabs, titles and details in the tone colors', () => {
    const svg = renderSvg({ ...diagram(), theme: undefined }, { paint: lightPaint })
    for (const text of ['almacén', 'shell', 'bash · zsh · fish', 'busca comandos en $PATH', '$ git push', 'tus ficheros', 'rwx', 'instala']) expect(svg).toContain(text)
    // Blue card tab and green value text from the light tones.
    expect(svg).toContain('fill="#1c6fb0"')
    expect(svg).toContain('fill="#155f3e"')
    expect(svg).toContain('stroke-dasharray="5 4"')
    expect(svg).not.toContain('draw-glow')
  })

  it('keep the theme and the new node keys through YAML', () => {
    const yaml = serializeDiagram(diagram())
    expect(yaml).toContain('theme: neon')
    expect(yaml).toContain('tab: shell')
    expect(yaml).toContain('color: blue')
    expect(yaml).toContain('border: dashed')
  })

  it('rejects an unknown tone', () => {
    expect(parseDiagram(source.replace('color: purple', 'color: pink')).ok).toBe(false)
  })
})

describe('Neón theme', () => {
  it('keeps the colors of the given theme and lights up every shape and edge', () => {
    for (const paint of [lightPaint, darkPaint]) {
      const svg = renderSvg(diagram(), { paint })
      expect(svg).toContain('<filter id="draw-glow"')
      // Every node, plus the label of the one edge.
      expect(svg.match(/<g filter="url\(#draw-glow\)"/g)).toHaveLength(diagram().nodes.length + 1)
      expect(svg).toContain('stroke-linecap="round" opacity="0.8" filter="url(#draw-glow)"')
      expect(svg).toContain(`fill="${paint.bg}"`)
    }
  })

  it('lets each node turn its glow on or off, whatever the theme', () => {
    const d = diagram()
    const lit = { ...d, theme: undefined, nodes: d.nodes.map((node) => (node.id === 'tag' ? { ...node, glow: true } : node)) }
    const light = renderSvg(lit, { paint: lightPaint })
    expect(light).toContain('<filter id="draw-glow"')
    expect(light.match(/<g filter="url\(#draw-glow\)"/g)).toHaveLength(1)
    const off = { ...d, nodes: d.nodes.map((node) => ({ ...node, glow: false })), edges: d.edges.map((edge) => ({ ...edge, glow: false })) }
    expect(renderSvg(off, { paint: darkPaint })).not.toMatch(/<g filter="url\(#draw-glow\)"/)
  })

  it('has scoped canvas variables for every theme', () => {
    const css = diagramThemeCss()
    for (const id of ['light', 'dark', 'blueprint', 'print']) expect(css).toContain(`[data-diagram-theme='${id}']`)
    expect(css).not.toContain('neon')
  })
})
