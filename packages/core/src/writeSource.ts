import { isMap, isScalar, isSeq, parseDocument, type Document, type YAMLMap, type YAMLSeq } from 'yaml'
import type { Diagram } from './schema.ts'
import { serializeDiagram } from './yaml.ts'

/**
 * Writes a diagram onto the YAML text it came from, changing only what differs,
 * so comments, blank lines and the user's formatting survive edits made on the
 * canvas or in the inspector (GitHub #27).
 *
 * Items are matched by identity: nodes and comment threads by id, edges by
 * their ends (and how many times that pair appears before), steps by position.
 * Matched items keep their YAML node, and with it their comments; new items are
 * created; items that no longer exist are dropped.
 */

const TOP_KEYS = ['draw', 'title', 'theme', 'legend', 'nodes', 'edges', 'comments', 'steps']
const NODE_KEYS = ['id', 'type', 'label', 'sub', 'in', 'layer', 'link', 'x', 'y', 'w', 'h', 'collapsed', 'tab', 'color', 'border', 'glow']
const EDGE_KEYS = ['from', 'to', 'kind', 'both', 'start', 'end', 'style', 'width', 'dash', 'head', 'color', 'glow', 'anim', 'route', 'label']

type Plain = Record<string, unknown>

export function writeDiagram(previous: string, next: Diagram): string {
  const fresh = serializeDiagram(next)
  const doc = parseDocument(previous)
  // Only rewrite in place a clean document of the current format; anything else starts over.
  if (doc.errors.length > 0 || !isMap(doc.contents) || !doc.contents.has('draw')) return fresh
  const canonical = parseDocument(fresh).toJS() as Plain
  syncMap(doc, doc.contents, canonical, TOP_KEYS, (key, value, current) => {
    if (key === 'nodes') return syncList(doc, current, value as Plain[], (n) => String(n.id), NODE_KEYS)
    if (key === 'edges') return syncList(doc, current, value as Plain[], edgeKey, EDGE_KEYS)
    if (key === 'comments') return syncList(doc, current, value as Plain[], (c) => String(c.id))
    return undefined
  })
  const out = doc.toString({ lineWidth: 0 })
  // A safety net: if the in-place result does not read back as the same diagram, write it fresh.
  return JSON.stringify(parseDocument(out).toJS()) === JSON.stringify(canonical) ? out : fresh
}

/** Identity of an edge: its ends plus how many times that pair appeared before it. */
function edgeKey(edge: Plain, index: number, list: Plain[]): string {
  const pair = `${String(edge.from)}>${String(edge.to)}`
  const seen = list.slice(0, index).filter((e) => `${String(e.from)}>${String(e.to)}` === pair).length
  return `${pair}#${seen}`
}

/**
 * Makes `map` hold exactly the keys of `target`: changed scalars keep their YAML
 * node (and comment), new keys go in canonical order, missing keys are removed.
 * `special` handles keys whose value is a list synced item by item.
 */
function syncMap(
  doc: Document,
  map: YAMLMap,
  target: Plain,
  order: string[],
  special?: (key: string, value: unknown, current: unknown) => unknown,
): void {
  for (const pair of [...map.items]) {
    const key = isScalar(pair.key) ? String(pair.key.value) : String(pair.key)
    if (!(key in target)) map.delete(key)
  }
  for (const [key, value] of Object.entries(target)) {
    const current = map.get(key, true)
    const handled = special?.(key, value, current)
    if (handled !== undefined) {
      if (handled !== current) map.set(key, handled)
      continue
    }
    if (isScalar(current) && (value === null || typeof value !== 'object')) {
      if (current.value !== value) current.value = value
      continue
    }
    if (current !== undefined && JSON.stringify((current as { toJSON(): unknown }).toJSON()) === JSON.stringify(value)) continue
    const node = doc.createNode(value)
    if (map.has(key)) {
      map.set(key, node)
    } else {
      // New keys take their canonical place among the existing ones.
      const rank = order.indexOf(key)
      const at = map.items.findIndex((p) => order.indexOf(isScalar(p.key) ? String(p.key.value) : String(p.key)) > rank)
      const pair = doc.createPair(key, node)
      if (rank < 0 || at < 0) map.items.push(pair)
      else map.items.splice(at, 0, pair)
    }
  }
}

/** Rebuilds a sequence in the target order, reusing the YAML item of every matched element. */
function syncList(
  doc: Document,
  current: unknown,
  target: Plain[],
  identity: (item: Plain, index: number, list: Plain[]) => string,
  order: string[] = [],
): YAMLSeq | undefined {
  if (!isSeq(current)) return undefined
  const old = new Map<string, YAMLMap>()
  const oldItems = current.items.map((item) => (isMap(item) ? (item.toJSON() as Plain) : {}))
  current.items.forEach((item, i) => {
    if (isMap(item)) old.set(identity(oldItems[i], i, oldItems), item)
  })
  current.items = target.map((item, i) => {
    const existing = old.get(identity(item, i, target))
    if (!existing) return doc.createNode(item) as YAMLMap
    syncMap(doc, existing, item, order)
    return existing
  })
  // Flow style ([]) cannot hold block maps; an empty list that gains items becomes a block list.
  if (current.items.length > 0) current.flow = false
  return current
}
