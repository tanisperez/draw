import { describe, expect, it } from 'vitest'
import { dashArray, edgeStroke, exportDrawio, headLength, importDrawio, lightPaint, parseDiagram, renderSvg, serializeDiagram, trimEnds } from './index.ts'

const source = `draw: 1
nodes:
  - id: a
    type: app.api
    x: 0
    y: 0
  - id: b
    type: data.database
    x: 400
    y: 0
edges:
  - from: a
    to: b
    width: 3
    dash: dashed
    start: dot
    end: block
    head: large
    color: blue
    glow: true
    label: lee
`

function diagram() {
  const result = parseDiagram(source)
  if (!result.ok) throw new Error(JSON.stringify(result.issues))
  return result.diagram
}

describe('arrow looks', () => {
  it('read the older style field as width and dash', () => {
    expect(edgeStroke({ from: 'a', to: 'b', style: 'thick' })).toEqual({ width: 3.5, dash: 'solid' })
    expect(edgeStroke({ from: 'a', to: 'b', style: 'dotted' })).toEqual({ width: 2, dash: 'dotted' })
    expect(edgeStroke({ from: 'a', to: 'b', style: 'thin', width: 4 })).toEqual({ width: 4, dash: 'solid' })
  })

  it('grow the head with the width and keep the old dashes at 2 px', () => {
    expect(headLength({ from: 'a', to: 'b' })).toBe(14)
    expect(headLength({ from: 'a', to: 'b', width: 4 })).toBe(20)
    expect(headLength({ from: 'a', to: 'b', width: 2, head: 'large' })).toBe(21)
    expect(dashArray('dashed', 2)).toBe('7 5')
    expect(dashArray('dotted', 2)).toBe('0.1 5')
  })

  it('stop the line where a solid or hollow head starts', () => {
    const t = trimEnds({ from: 'a', to: 'b' }, { x: 0, y: 0 }, { x: 100, y: 0 }, 'right', 'left')
    expect(t).toEqual({ source: { x: 0, y: 0 }, target: { x: 86, y: 0 } })
    const open = trimEnds({ from: 'a', to: 'b', end: 'open' }, { x: 0, y: 0 }, { x: 100, y: 0 }, 'right', 'left')
    expect(open.target).toEqual({ x: 100, y: 0 })
  })

  it('render width, dash, heads, tone, label pill and glow', () => {
    const svg = renderSvg(diagram(), { paint: lightPaint })
    const blue = lightPaint.tone.blue
    expect(svg).toContain(`stroke="${blue.base}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="8.5 6"`)
    expect(svg).toMatch(/<marker id="draw-dot-[^"]+"/)
    expect(svg).toMatch(/<marker id="draw-block-[^"]+"/)
    // Hollow block on the canvas color.
    expect(svg).toContain(`fill="${lightPaint.bg}" stroke="${blue.base}"`)
    // Pill on the soft fill of the tone, text in the tone text.
    expect(svg).toContain(`rx="5" fill="${blue.fill}" stroke="${blue.base}"`)
    expect(svg).toContain(`fill="${blue.text}">lee</text>`)
    expect(svg).toContain('<filter id="draw-glow"')
  })

  it('keep the new keys through YAML and draw.io', async () => {
    const yaml = serializeDiagram(diagram())
    for (const line of ['width: 3', 'dash: dashed', 'start: dot', 'end: block', 'head: large', 'color: blue', 'glow: true']) expect(yaml).toContain(line)
    const back = (await importDrawio(exportDrawio(diagram()))).diagram.edges[0]
    expect(back).toMatchObject({ width: 3, dash: 'dashed', start: 'dot', end: 'block' })
  })

  it('rejects an unknown head', () => {
    expect(parseDiagram(source.replace('end: block', 'end: arrow')).ok).toBe(false)
  })
})
