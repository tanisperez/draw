import { z } from 'zod'

/**
 * Meaning of a connection. It drives the edge color and the view filters
 * (Red, Datos, Seguridad, Observabilidad).
 */
export const EdgeKind = z.enum(['sync', 'data', 'event', 'security', 'observability', 'network', 'neutral'])
export type EdgeKind = z.infer<typeof EdgeKind>

/** Older combined stroke field. Still read: `thick` and `thin` are widths, `dashed` and `dotted` are dashes. */
export const EdgeStyle = z.enum(['solid', 'dashed', 'dotted', 'thick', 'thin'])
export type EdgeStyle = z.infer<typeof EdgeStyle>

export const EdgeDash = z.enum(['solid', 'dashed', 'dotted'])
export type EdgeDash = z.infer<typeof EdgeDash>

/** Arrowhead size against the automatic one, which grows with the stroke width. */
export const HeadSize = z.enum(['small', 'auto', 'large'])
export type HeadSize = z.infer<typeof HeadSize>

export const EdgeAnimation = z.enum(['none', 'flow', 'packets', 'pulse'])
export type EdgeAnimation = z.infer<typeof EdgeAnimation>

/** Arrowhead shapes, from the Flechas board. */
export const EdgeEnd = z.enum(['filled', 'open', 'block', 'dot', 'circle', 'diamond', 'diamond-open', 'one', 'many', 'none'])
export type EdgeEnd = z.infer<typeof EdgeEnd>

export const Route = z.enum(['straight', 'orthogonal', 'curve'])
export type Route = z.infer<typeof Route>

/** Color tones of the scheme shapes, the soft fills of the Telaio palette. */
export const Tone = z.enum(['gray', 'indigo', 'green', 'amber', 'red', 'teal', 'blue', 'purple'])
export type Tone = z.infer<typeof Tone>

/** Diagram themes. Without one, the canvas follows the app theme. */
export const ThemeName = z.enum(['light', 'dark', 'blueprint', 'print', 'neon'])
export type ThemeName = z.infer<typeof ThemeName>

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
  /** Title tab of a scheme panel or card. */
  tab: z.string().optional(),
  /** Color tone of a scheme shape. */
  color: Tone.optional(),
  /** Border of a scheme shape. Default: solid. */
  border: z.enum(['solid', 'dashed']).optional(),
  /** Soft halo in the node's color. Default: on in the Neón theme, off elsewhere. */
  glow: z.boolean().optional(),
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
  /** Stroke width in px. Default: 2. */
  width: z.number().positive().max(12).optional(),
  dash: EdgeDash.optional(),
  head: HeadSize.optional(),
  /** One of the scheme tones, in place of the color of its kind. */
  color: Tone.optional(),
  /** Soft halo on the line, its heads and its label. Default: on with `theme: neon`. */
  glow: z.boolean().optional(),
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

/** A message in a comment thread. */
export const CommentMessageSchema = z.strictObject({
  author: z.string(),
  /** ISO 8601 date and time. */
  at: z.string(),
  text: z.string(),
})

/** A comment thread on a node, stored in the file so it travels with the diagram. */
export const CommentThreadSchema = z.strictObject({
  id: Id,
  on: Id,
  resolved: z.boolean().optional(),
  messages: z.array(CommentMessageSchema).min(1),
})
export type CommentThread = z.infer<typeof CommentThreadSchema>
export type CommentMessage = z.infer<typeof CommentMessageSchema>

export const DiagramSchema = z
  .strictObject({
    draw: z.literal(1),
    title: z.string().optional(),
    /** Theme the diagram is drawn with, on the canvas and in exports. */
    theme: ThemeName.optional(),
    /** Where the automatic legend of connection meanings shows; absent means no legend. */
    legend: z.enum(['bottom-left', 'top-right']).optional(),
    nodes: z.array(NodeSchema).default([]),
    edges: z.array(EdgeSchema).default([]),
    steps: z.array(StepSchema).optional(),
    comments: z.array(CommentThreadSchema).optional(),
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
    diagram.comments?.forEach((thread, i) => {
      if (!ids.has(thread.on)) ctx.addIssue({ code: 'custom', path: ['comments', i, 'on'], message: `unknown node "${thread.on}"` })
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
