import { parseDocument, stringify } from 'yaml'
import { DiagramSchema, type Diagram } from './schema.ts'

export interface DiagramIssue {
  message: string
  /** 1-based line in the source, when it can be located. */
  line?: number
  path: (string | number)[]
}

export type ParseResult = { ok: true; diagram: Diagram } | { ok: false; issues: DiagramIssue[] }

/** Parses and validates a `.pianta.yaml` source. Never throws. */
export function parseDiagram(source: string): ParseResult {
  const doc = parseDocument(source)
  const lineOf = (offset: number | undefined) =>
    offset === undefined ? undefined : source.slice(0, offset).split('\n').length

  if (doc.errors.length > 0) {
    return {
      ok: false,
      issues: doc.errors.map((e) => ({ message: e.message, line: lineOf(e.pos[0]), path: [] })),
    }
  }

  const result = DiagramSchema.safeParse(doc.toJS())
  if (result.success) return { ok: true, diagram: result.data }

  return {
    ok: false,
    issues: result.error.issues.map((issue) => {
      const path = issue.path.filter((p): p is string | number => typeof p !== 'symbol')
      const node = doc.getIn(path, true) as { range?: [number, number, number] } | undefined
      return { message: issue.message, path, line: lineOf(node?.range?.[0]) }
    }),
  }
}

/** Serializes a diagram to YAML. */
export function serializeDiagram(diagram: Diagram): string {
  return stringify(diagram, { lineWidth: 0 })
}
