import { Resvg } from '@resvg/resvg-js'

/** Rasterizes an SVG with resvg. Text uses the system fonts (Geist when installed). */
export function svgToPng(svg: string, scale = 2): Uint8Array {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'zoom', value: scale },
    font: { loadSystemFonts: true, defaultFontFamily: 'Geist' },
  })
  return resvg.render().asPng()
}
