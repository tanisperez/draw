import { componentInfo } from './catalog.ts'
import type { Diagram, DiagramNode } from './schema.ts'

export interface DiagramDiff {
  added: DiagramNode[]
  removed: DiagramNode[]
  /** Nodes whose content changed (not just their position). */
  changed: DiagramNode[]
  addedEdges: number
  removedEdges: number
}

const edgeKey = (e: Diagram['edges'][number]) => JSON.stringify([e.from, e.to, e.kind ?? '', e.label ?? ''])

/** What changed from `before` to `after`, by node id and by edge ends. */
export function diffDiagrams(before: Diagram, after: Diagram): DiagramDiff {
  const old = new Map(before.nodes.map((n) => [n.id, n]))
  const now = new Map(after.nodes.map((n) => [n.id, n]))
  const content = (n: DiagramNode) => JSON.stringify([n.type, n.label, n.sub, n.in, n.layer, n.link, n.collapsed])
  const count = (edges: Diagram['edges']) => {
    const m = new Map<string, number>()
    for (const e of edges) m.set(edgeKey(e), (m.get(edgeKey(e)) ?? 0) + 1)
    return m
  }
  const a = count(before.edges)
  const b = count(after.edges)
  let addedEdges = 0
  let removedEdges = 0
  for (const [key, n] of b) addedEdges += Math.max(0, n - (a.get(key) ?? 0))
  for (const [key, n] of a) removedEdges += Math.max(0, n - (b.get(key) ?? 0))
  return {
    added: after.nodes.filter((n) => !old.has(n.id)),
    removed: before.nodes.filter((n) => !now.has(n.id)),
    changed: after.nodes.filter((n) => old.has(n.id) && content(old.get(n.id)!) !== content(n)),
    addedEdges,
    removedEdges,
  }
}

const name = (n: DiagramNode) => n.label ?? componentInfo(n.type).name

/** One line for the history, as in "Añadido Kafka y su topic". */
export function describeDiff(diff: DiagramDiff): string {
  const parts: string[] = []
  const list = (nodes: DiagramNode[]) =>
    nodes.length <= 2 ? nodes.map(name).join(' y ') : `${nodes.slice(0, 2).map(name).join(', ')} y ${nodes.length - 2} más`
  if (diff.added.length) parts.push(`Añadido ${list(diff.added)}`)
  if (diff.removed.length) parts.push(`Quitado ${list(diff.removed)}`)
  if (diff.changed.length && parts.length === 0) parts.push(`Cambiado ${list(diff.changed)}`)
  const edges = diff.addedEdges - diff.removedEdges
  if (parts.length === 0 && (diff.addedEdges || diff.removedEdges)) {
    parts.push(edges >= 0 ? `${diff.addedEdges} conexiones nuevas` : `${diff.removedEdges} conexiones menos`)
  }
  return parts.join(' · ') || 'Posiciones y estilo'
}
