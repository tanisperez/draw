import { z } from 'zod'

/**
 * Meaning of a connection. It drives the edge color and the view filters
 * (Red, Datos, Seguridad, Observabilidad).
 */
export const EdgeKind = z.enum(['sync', 'data', 'event', 'security', 'observability', 'network', 'neutral'])
export type EdgeKind = z.infer<typeof EdgeKind>

export const EdgeStyle = z.enum(['solid', 'dashed', 'dotted', 'thick', 'thin'])
export type EdgeStyle = z.infer<typeof EdgeStyle>

export const EdgeAnimation = z.enum(['none', 'flow', 'packets', 'pulse'])
export type EdgeAnimation = z.infer<typeof EdgeAnimation>

/** Arrowhead shapes, from the Conectores board. */
export const EdgeEnd = z.enum(['filled', 'open', 'dot', 'diamond', 'none'])
export type EdgeEnd = z.infer<typeof EdgeEnd>

export const Route = z.enum(['straight', 'orthogonal', 'curve'])
export type Route = z.infer<typeof Route>

const Id = z.string().regex(/^[A-Za-z0-9_-]+$/, 'ids may only use letters, digits, "_" and "-"')

export const NodeSchema = z.strictObject({
  id: Id,
  /** Component id from the library, for example `app.microservice` or `k8s.namespace`. */
  type: z.string().min(1),
  label: z.string().optional(),
  sub: z.string().optional(),
  /** Id of the container this node is nested in. */
  in: Id.optional(),
  layer: z.string().optional(),
  link: z.string().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  w: z.number().positive().optional(),
  h: z.number().positive().optional(),
  /** A collapsed container shows as a summary card; its contents stay in the file. */
  collapsed: z.boolean().optional(),
})
export type DiagramNode = z.infer<typeof NodeSchema>

export const EdgeSchema = z.strictObject({
  from: Id,
  to: Id,
  kind: EdgeKind.optional(),
  /** Shorthand for an arrowhead at both ends, the same as `end`. */
  both: z.boolean().optional(),
  /** Marker at the source end. Default: none (or the end marker with `both`). */
  start: EdgeEnd.optional(),
  /** Marker at the target end. Default: filled. */
  end: EdgeEnd.optional(),
  style: EdgeStyle.optional(),
  anim: EdgeAnimation.optional(),
  route: Route.optional(),
  label: z.string().optional(),
})
export type DiagramEdge = z.infer<typeof EdgeSchema>

/** A presentation step: the elements in focus and a caption. The rest fades while presenting. */
export const StepSchema = z.strictObject({
  title: z.string(),
  text: z.string().optional(),
  focus: z.array(Id).default([]),
})
export type PresentationStep = z.infer<typeof StepSchema>

export const DiagramSchema = z
  .strictObject({
    pianta: z.literal(1),
    title: z.string().optional(),
    /** Where the automatic legend of connection meanings shows; absent means no legend. */
    legend: z.enum(['bottom-left', 'top-right']).optional(),
    nodes: z.array(NodeSchema).default([]),
    edges: z.array(EdgeSchema).default([]),
    steps: z.array(StepSchema).optional(),
  })
  .superRefine((diagram, ctx) => {
    const ids = new Set<string>()
    diagram.nodes.forEach((node, i) => {
      if (ids.has(node.id)) {
        ctx.addIssue({ code: 'custom', path: ['nodes', i, 'id'], message: `duplicate node id "${node.id}"` })
      }
      ids.add(node.id)
    })
    diagram.nodes.forEach((node, i) => {
      if (node.in !== undefined && !ids.has(node.in)) {
        ctx.addIssue({ code: 'custom', path: ['nodes', i, 'in'], message: `unknown container "${node.in}"` })
      }
    })
    diagram.steps?.forEach((step, i) => {
      step.focus.forEach((id, j) => {
        if (!ids.has(id)) ctx.addIssue({ code: 'custom', path: ['steps', i, 'focus', j], message: `unknown node "${id}"` })
      })
    })
    diagram.edges.forEach((edge, i) => {
      for (const end of ['from', 'to'] as const) {
        if (!ids.has(edge[end])) {
          ctx.addIssue({ code: 'custom', path: ['edges', i, end], message: `unknown node "${edge[end]}"` })
        }
      }
    })
  })
export type Diagram = z.infer<typeof DiagramSchema>
