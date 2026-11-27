import type { Paint } from './paint.ts'
import type { Diagram, EdgeKind } from './schema.ts'

export const EDGE_KIND_LABELS: Record<EdgeKind, string> = {
  sync: 'Síncrona',
  data: 'Datos',
  event: 'Eventos',
  security: 'Seguridad',
  observability: 'Observabilidad',
  network: 'Red',
  neutral: 'Neutra',
}

const ORDER: EdgeKind[] = ['sync', 'data', 'event', 'security', 'observability', 'network', 'neutral']

export interface LegendEntry {
  kind: EdgeKind
  label: string
  count: number
}

/** Meanings used by the diagram's connections, with how many of each. */
export function legendEntries(diagram: Diagram): LegendEntry[] {
  const counts = new Map<EdgeKind, number>()
  for (const edge of diagram.edges) counts.set(edge.kind ?? 'neutral', (counts.get(edge.kind ?? 'neutral') ?? 0) + 1)
  return ORDER.filter((k) => counts.has(k)).map((kind) => ({ kind, label: EDGE_KIND_LABELS[kind], count: counts.get(kind)! }))
}

export const LEGEND_WIDTH = 200
const ROW = 22
const HEAD = 30

export function legendSize(entries: LegendEntry[]): { w: number; h: number } {
  return { w: LEGEND_WIDTH, h: HEAD + entries.length * ROW + 8 }
}

/** The legend card at (0, 0). Fonts come from the caller's text attributes. */
export function legendMarkup(entries: LegendEntry[], paint: Paint, fonts: { sans: string; mono: string }): string {
  const { w, h } = legendSize(entries)
  const rows = entries
    .map((e, i) => {
      const y = HEAD + i * ROW + 11
      return (
        `<path d="M14 ${y} H42" stroke="${paint.edge[e.kind]}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M38 ${y - 4} L44 ${y} L38 ${y + 4} Z" fill="${paint.edge[e.kind]}"/>` +
        `<text x="54" y="${y + 4}" font-family="${fonts.sans}" font-size="12" fill="${paint.fg}">${e.label}</text>` +
        `<text x="${w - 14}" y="${y + 4}" text-anchor="end" font-family="${fonts.mono}" font-size="11" fill="${paint.fgSubtle}">${e.count}</text>`
      )
    })
    .join('')
  return (
    `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="10" fill="${paint.raised}" stroke="${paint.border}"/>` +
    `<text x="14" y="20" font-family="${fonts.sans}" font-size="10.5" font-weight="600" letter-spacing="0.6" fill="${paint.fgSubtle}">CONEXIONES</text>` +
    rows
  )
}
