import type { Paint } from './paint.ts'
import { dashArray, edgeStroke } from './arrows.ts'
import type { Diagram, EdgeDash, EdgeKind } from './schema.ts'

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
  /** The dash most edges of this meaning use, so the legend reads without color too. */
  dash: EdgeDash
}

/** Meanings used by the diagram's connections, with how many of each. */
export function legendEntries(diagram: Diagram): LegendEntry[] {
  const counts = new Map<EdgeKind, number>()
  const dashes = new Map<EdgeKind, Map<EdgeDash, number>>()
  for (const edge of diagram.edges) {
    const kind = edge.kind ?? 'neutral'
    counts.set(kind, (counts.get(kind) ?? 0) + 1)
    const byDash = dashes.get(kind) ?? new Map<EdgeDash, number>()
    const { dash } = edgeStroke(edge)
    byDash.set(dash, (byDash.get(dash) ?? 0) + 1)
    dashes.set(kind, byDash)
  }
  const common = (kind: EdgeKind): EdgeDash => [...dashes.get(kind)!].sort((a, b) => b[1] - a[1])[0][0]
  return ORDER.filter((k) => counts.has(k)).map((kind) => ({ kind, label: EDGE_KIND_LABELS[kind], count: counts.get(kind)!, dash: common(kind) }))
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
      const dashes = dashArray(e.dash, 2)
      return (
        `<path d="M14 ${y} H40" stroke="${paint.edge[e.kind]}" stroke-width="2" stroke-linecap="round"${dashes ? ` stroke-dasharray="${dashes}"` : ''}/>` +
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
