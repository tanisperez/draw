import { darkPaint, extractEmbeddedSource, lightPaint, renderSvg, type Diagram } from '@pianta/core'
import geist400 from '@fontsource/geist/files/geist-latin-400-normal.woff2?url'
import geist600 from '@fontsource/geist/files/geist-latin-600-normal.woff2?url'
import geistMono400 from '@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff2?url'

export interface ExportOptions {
  theme: 'light' | 'dark'
  transparent: boolean
  embed: boolean
  animations: boolean
  /** Node ids to export; everything when empty. */
  only: string[]
  legend?: 'bottom-left' | 'top-right'
}

export function exportSvg(diagram: Diagram, source: string, options: ExportOptions): string {
  return renderSvg(diagram, {
    paint: options.theme === 'dark' ? darkPaint : lightPaint,
    background: !options.transparent,
    animations: options.animations,
    embedSource: options.embed ? source : undefined,
    only: options.only.length > 0 ? new Set(options.only) : undefined,
    legend: options.legend,
  })
}

let fontCss: Promise<string> | undefined

/** Geist as base64 `@font-face` rules. An SVG drawn into a canvas cannot load web fonts by URL. */
function embeddedFonts(): Promise<string> {
  fontCss ??= Promise.all(
    [
      ['Geist', 400, geist400],
      ['Geist', 600, geist600],
      ['Geist Mono', 400, geistMono400],
    ].map(async ([family, weight, url]) => {
      const bytes = new Uint8Array(await (await fetch(url as string)).arrayBuffer())
      let binary = ''
      for (const byte of bytes) binary += String.fromCharCode(byte)
      return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${btoa(binary)}) format('woff2')}`
    }),
  ).then((rules) => rules.join(''))
  return fontCss
}

/** Rasterizes an SVG document to PNG at the given scale. */
export async function svgToPng(svg: string, scale: number): Promise<Blob> {
  const withFonts = svg.replace('<defs>', `<defs><style>${await embeddedFonts()}</style>`)
  const width = Number(/width="(\d+)"/.exec(svg)?.[1] ?? 0)
  const height = Number(/height="(\d+)"/.exec(svg)?.[1] ?? 0)
  const url = URL.createObjectURL(new Blob([withFonts], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d')!
    context.scale(scale, scale)
    context.drawImage(image, 0, 0, width, height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png'),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Text of a document the user opened or dropped: YAML as is, or the diagram
 * embedded in an SVG exported by Pianta. Undefined when there is none.
 */
export function sourceFromFile(name: string, text: string): string | undefined {
  if (name.toLowerCase().endsWith('.svg') || text.trimStart().startsWith('<')) return extractEmbeddedSource(text)
  return text
}
