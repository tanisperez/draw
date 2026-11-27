import { z } from 'zod'
import { addEdge, addNode, removeEdges, removeNodes, updateEdge, updateNode } from './ops.ts'
import { DiagramSchema, EdgeSchema, NodeSchema, type Diagram } from './schema.ts'

/**
 * Small, targeted changes to a diagram, so an agent can edit a file without
 * rewriting it. Edges are addressed by their ends (and an optional index among
 * repeats), never by position in the list.
 */
const EdgeRef = z.object({ from: z.string(), to: z.string(), nth: z.number().int().min(0).optional() })

export const PatchOp = z.discriminatedUnion('op', [
  z.object({ op: z.literal('add_node'), node: NodeSchema }),
  z.object({ op: z.literal('update_node'), id: z.string(), set: NodeSchema.partial().omit({ id: true }) }),
  z.object({ op: z.literal('remove_node'), id: z.string() }),
  z.object({ op: z.literal('add_edge'), edge: EdgeSchema }),
  z.object({ op: z.literal('update_edge'), edge: EdgeRef, set: EdgeSchema.partial().omit({ from: true, to: true }) }),
  z.object({ op: z.literal('remove_edge'), edge: EdgeRef }),
  z.object({ op: z.literal('set_title'), title: z.string() }),
])
export type PatchOp = z.infer<typeof PatchOp>
export const Patch = z.array(PatchOp)

export type PatchResult = { ok: true; diagram: Diagram } | { ok: false; error: string }

function findEdge(diagram: Diagram, ref: z.infer<typeof EdgeRef>): number {
  const matches = diagram.edges.map((e, i) => (e.from === ref.from && e.to === ref.to ? i : -1)).filter((i) => i >= 0)
  return matches[ref.nth ?? 0] ?? -1
}

/** Applies every operation in order; the result is validated as a whole. */
export function applyPatch(diagram: Diagram, ops: PatchOp[]): PatchResult {
  let next = diagram
  for (const [i, op] of ops.entries()) {
    const fail = (why: string): PatchResult => ({ ok: false, error: `operation ${i + 1} (${op.op}): ${why}` })
    switch (op.op) {
      case 'add_node':
        if (next.nodes.some((n) => n.id === op.node.id)) return fail(`node "${op.node.id}" already exists`)
        next = addNode(next, op.node)
        break
      case 'update_node':
        if (!next.nodes.some((n) => n.id === op.id)) return fail(`unknown node "${op.id}"`)
        next = updateNode(next, op.id, op.set)
        break
      case 'remove_node':
        if (!next.nodes.some((n) => n.id === op.id)) return fail(`unknown node "${op.id}"`)
        next = removeNodes(next, [op.id])
        break
      case 'add_edge':
        next = addEdge(next, op.edge)
        break
      case 'update_edge': {
        const index = findEdge(next, op.edge)
        if (index < 0) return fail(`no edge ${op.edge.from} -> ${op.edge.to}`)
        next = updateEdge(next, index, op.set)
        break
      }
      case 'remove_edge': {
        const index = findEdge(next, op.edge)
        if (index < 0) return fail(`no edge ${op.edge.from} -> ${op.edge.to}`)
        next = removeEdges(next, [index])
        break
      }
      case 'set_title':
        next = { ...next, title: op.title }
        break
    }
  }
  const checked = DiagramSchema.safeParse(next)
  if (!checked.success) return { ok: false, error: checked.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ') }
  return { ok: true, diagram: checked.data }
}
