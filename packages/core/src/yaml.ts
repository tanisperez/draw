import { parseDocument, stringify } from 'yaml'
import { DiagramSchema, type Diagram } from './schema.ts'

export interface DiagramIssue {
  message: string
  /** The YAML parser's error code (BAD_INDENT, MISSING_CHAR...) or "schema" for a validation error. */
  code?: string
  /** 1-based line in the source, when it can be located. */
  line?: number
  path: (string | number)[]
}

export type ParseResult = { ok: true; diagram: Diagram } | { ok: false; issues: DiagramIssue[] }

/**
 * Files written before the rename to Draw start with `pianta: 1`; they are read
 * as `draw: 1` and saved with the new key.
 */
function upgradeLegacy(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  const { pianta, ...rest } = value as Record<string, unknown>
  if (pianta === undefined || 'draw' in rest) return value
  return { draw: pianta, ...rest }
}

/** Parses and validates a `.draw.yaml` source. Never throws. */
export function parseDiagram(source: string): ParseResult {
  const doc = parseDocument(source)
  const lineOf = (offset: number | undefined) =>
    offset === undefined ? undefined : source.slice(0, offset).split('\n').length

  if (doc.errors.length > 0) {
    return {
      ok: false,
      issues: doc.errors.map((e) => ({ message: e.message, code: e.code, line: lineOf(e.pos[0]), path: [] })),
    }
  }

  // Offset of the closest node on the path, so a missing key points at the item that lacks it.
  const rangeStart = (path: (string | number)[]) => {
    for (let depth = path.length; depth > 0; depth--) {
      const node = doc.getIn(path.slice(0, depth), true) as { range?: [number, number, number] } | undefined
      if (node?.range) return node.range[0]
    }
    return undefined
  }

  const result = DiagramSchema.safeParse(upgradeLegacy(doc.toJS()))
  if (result.success) return { ok: true, diagram: result.data }

  return {
    ok: false,
    issues: result.error.issues.map((issue) => {
      const path = issue.path.filter((p): p is string | number => typeof p !== 'symbol')
      return { message: issue.message, code: 'schema', path, line: lineOf(rangeStart(path)) }
    }),
  }
}

const NODE_KEYS = ['id', 'type', 'label', 'sub', 'in', 'layer', 'link', 'x', 'y', 'w', 'h', 'collapsed'] as const
const EDGE_KEYS = ['from', 'to', 'kind', 'both', 'start', 'end', 'style', 'anim', 'route', 'label'] as const

/** Copies the given keys in a fixed order, so edits never reshuffle the YAML. */
function ordered<T extends object>(value: T, keys: readonly (keyof T)[]): T {
  const out: Partial<T> = {}
  for (const key of keys) if (value[key] !== undefined) out[key] = value[key]
  return out as T
}

/** Serializes a diagram to YAML with a stable key order. */
export function serializeDiagram(diagram: Diagram): string {
  const clean: Diagram = {
    draw: diagram.draw,
    ...(diagram.title !== undefined ? { title: diagram.title } : {}),
    ...(diagram.legend !== undefined ? { legend: diagram.legend } : {}),
    nodes: diagram.nodes.map((n) => ordered(n, NODE_KEYS)),
    edges: diagram.edges.map((e) => ordered(e, EDGE_KEYS)),
    ...(diagram.comments && diagram.comments.length > 0
      ? { comments: diagram.comments.map((c) => ({ id: c.id, on: c.on, ...(c.resolved ? { resolved: true } : {}), messages: c.messages })) }
      : {}),
    ...(diagram.steps && diagram.steps.length > 0 ? { steps: diagram.steps.map((s) => ({ title: s.title, ...(s.text ? { text: s.text } : {}), focus: s.focus })) } : {}),
  }
  return stringify(clean, { lineWidth: 0 })
}
