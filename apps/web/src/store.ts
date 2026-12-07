import { create } from 'zustand'
import { layoutDiagram } from './layout.ts'
import {
  addEdge,
  addNode,
  arrangeNodes,
  extractFragment,
  insertFragment,
  componentInfo,
  containerAt,
  absoluteBox,
  isContainer,
  parseDiagram,
  reconnectEdge,
  removeEdges,
  removeNodes,
  reparent,
  sampleDiagram,
  serializeDiagram,
  writeDiagram,
  uniqueId,
  updateEdge,
  updateNode,
  withDescendants,
  type Diagram,
  type DiagramEdge,
  type DiagramIssue,
  type DiagramNode,
  type Arrange,
  type EdgeKind,
  type Point,
  type PresentationStep,
} from '@draw/core'

/** Views from the "Un modelo, varias vistas" board: each shows the connections of some meanings. */
export const VIEWS = {
  all: { label: 'Vista general', kinds: null },
  network: { label: 'Red', kinds: ['sync', 'network'] },
  data: { label: 'Datos', kinds: ['data', 'event'] },
  security: { label: 'Seguridad', kinds: ['security'] },
  observability: { label: 'Observabilidad', kinds: ['observability'] },
} as const satisfies Record<string, { label: string; kinds: readonly EdgeKind[] | null }>
export type ViewId = keyof typeof VIEWS

export interface Selection {
  nodes: string[]
  /** Indexes into `diagram.edges`. */
  edges: number[]
}

const HISTORY_LIMIT = 200
/** Edits with the same key closer than this are merged into one undo step (typing). */
const COALESCE_MS = 800

interface Snapshot {
  diagram: Diagram
  source: string
}

interface EditorState {
  /** YAML text shown in the code panel. */
  source: string
  /** Last valid diagram. It stays on screen while the source has errors. */
  diagram: Diagram
  issues: DiagramIssue[]
  selection: Selection
  /** Undo and redo keep the text with the diagram, so comments and formatting come back too. */
  past: Snapshot[]
  future: Snapshot[]
  /** Text of the last valid diagram (the source may hold invalid text being typed). */
  validSource: string
  lastEdit: { key: string; at: number } | null
  /** Increases every time a different document is loaded, so the canvas can refit the view. */
  documentVersion: number
  /** Increases when the canvas should fit the whole diagram in view. */
  fitRequest: number
  view: ViewId
  layingOut: boolean

  /** Replaces the source from the code panel and re-parses it. */
  setSource: (source: string) => void
  /** Loads a whole new document, clearing history. Invalid text is kept so it can be fixed. */
  load: (source: string) => void
  setTitle: (title: string | undefined) => void
  setLegend: (legend: Diagram['legend']) => void
  setTheme: (theme: Diagram['theme']) => void
  /** Starts a comment thread on a node. */
  addComment: (on: string, author: string, text: string) => void
  reply: (threadId: string, author: string, text: string) => void
  setResolved: (threadId: string, resolved: boolean) => void
  deleteThread: (threadId: string) => void
  /** Adds a presentation step focused on the current selection. */
  addStep: () => void
  updateStep: (index: number, patch: Partial<PresentationStep>) => void
  removeStep: (index: number) => void
  moveStep: (index: number, by: -1 | 1) => void
  /** Replaces the whole diagram as one undoable edit (generators, imports into the current document). */
  replaceDiagram: (diagram: Diagram) => void
  undo: () => void
  redo: () => void
  select: (selection: Selection) => void

  updateNode: (id: string, patch: Partial<DiagramNode>, coalesceKey?: string) => void
  updateEdge: (index: number, patch: Partial<DiagramEdge>, coalesceKey?: string) => void
  /** Adds a library component centered on `center` (diagram coordinates). */
  addComponent: (type: string, center: Point) => void
  connect: (from: string, to: string) => void
  /** Moves an edge's ends to other nodes. */
  reconnect: (index: number, from: string, to: string) => void
  /** Applies a drag: new positions, then nests each moved node in the container under its center. */
  moveNodes: (moves: { id: string; x: number; y: number }[]) => void
  deleteSelection: () => void
  remove: (nodeIds: string[], edgeIndexes: number[]) => void
  /** YAML of the selected nodes (with their contents and inner edges), or null when nothing is selected. */
  copySelection: () => string | null
  /** Pastes a Draw YAML fragment; returns false when the text is not one. */
  paste: (text: string) => boolean
  duplicate: () => void
  /** Moves the selected nodes in the drawing order: to the front, one step, or to the back. */
  arrange: (where: Arrange) => void
  selectAll: () => void
  /** Moves the selected nodes by the given amount. */
  nudge: (dx: number, dy: number) => void
  setView: (view: ViewId) => void
  requestFit: () => void
  /** Arranges the diagram, or only the contents of the selected container, with ELK. */
  autolayout: () => Promise<void>
}

const initial = parseDiagram(sampleDiagram)
if (!initial.ok) throw new Error('The sample diagram must be valid')

const emptySelection: Selection = { nodes: [], edges: [] }
let lastPasted = ''
let pasteCount = 0
const emptyDiagram: Diagram = { draw: 1, nodes: [], edges: [] }

/** Source of a new, empty document. */
export const NEW_DOCUMENT = 'draw: 1\ntitle: sin-titulo\nnodes: []\nedges: []\n'

export const useEditor = create<EditorState>()((set, get) => {
  /**
   * Records `next` as the new diagram. Ignored while the source has errors:
   * rewriting the text from the last valid diagram would lose what is being typed.
   */
  function commit(next: Diagram, options: { coalesceKey?: string; selection?: Selection } = {}) {
    const state = get()
    if (state.issues.length > 0 || next === state.diagram) return
    const now = Date.now()
    const merge = options.coalesceKey !== undefined && state.lastEdit?.key === options.coalesceKey && now - state.lastEdit.at < COALESCE_MS
    const source = writeDiagram(state.source, next)
    set({
      diagram: next,
      source,
      validSource: source,
      past: merge ? state.past : [...state.past, { diagram: state.diagram, source: state.validSource }].slice(-HISTORY_LIMIT),
      future: [],
      lastEdit: options.coalesceKey !== undefined ? { key: options.coalesceKey, at: now } : null,
      selection: options.selection ?? clampSelection(state.selection, next),
    })
  }

  return {
    source: sampleDiagram,
    diagram: initial.diagram,
    issues: [],
    selection: emptySelection,
    past: [],
    future: [],
    validSource: sampleDiagram,
    lastEdit: null,
    documentVersion: 0,
    fitRequest: 0,
    view: 'all',
    layingOut: false,

    setSource: (source) => {
      const result = parseDiagram(source)
      const state = get()
      if (!result.ok) {
        set({ source, issues: result.issues })
        return
      }
      const now = Date.now()
      const merge = state.lastEdit?.key === 'source' && now - state.lastEdit.at < COALESCE_MS
      set({
        source,
        validSource: source,
        diagram: result.diagram,
        issues: [],
        past: merge ? state.past : [...state.past, { diagram: state.diagram, source: state.validSource }].slice(-HISTORY_LIMIT),
        future: [],
        lastEdit: { key: 'source', at: now },
        selection: clampSelection(state.selection, result.diagram),
      })
    },

    load: (source) => {
      const result = parseDiagram(source)
      const reset = { source, past: [], future: [], lastEdit: null, selection: emptySelection, documentVersion: get().documentVersion + 1 }
      if (result.ok) set({ ...reset, validSource: source, diagram: result.diagram, issues: [] })
      else set({ ...reset, validSource: serializeDiagram(emptyDiagram), diagram: emptyDiagram, issues: result.issues })
    },

    replaceDiagram: (diagram) => commit(diagram),

    addComment: (on, author, text) => {
      const { diagram } = get()
      const comments = diagram.comments ?? []
      let n = comments.length + 1
      while (comments.some((c) => c.id === `c${n}`)) n++
      commit({ ...diagram, comments: [...comments, { id: `c${n}`, on, messages: [{ author, at: new Date().toISOString(), text }] }] })
    },
    reply: (threadId, author, text) => {
      const { diagram } = get()
      const comments = (diagram.comments ?? []).map((c) =>
        c.id === threadId ? { ...c, messages: [...c.messages, { author, at: new Date().toISOString(), text }] } : c,
      )
      commit({ ...diagram, comments })
    },
    setResolved: (threadId, resolved) => {
      const { diagram } = get()
      const comments = (diagram.comments ?? []).map((c) => {
        if (c.id !== threadId) return c
        const { resolved: _old, ...rest } = c
        return resolved ? { ...rest, resolved: true } : rest
      })
      commit({ ...diagram, comments })
    },
    deleteThread: (threadId) => {
      const { diagram } = get()
      commit({ ...diagram, comments: (diagram.comments ?? []).filter((c) => c.id !== threadId) })
    },

    addStep: () => {
      const { diagram, selection } = get()
      const steps = diagram.steps ?? []
      const focus = [...selection.nodes]
      // Edges bring their ends into focus.
      for (const i of selection.edges) for (const id of [diagram.edges[i].from, diagram.edges[i].to]) if (!focus.includes(id)) focus.push(id)
      commit({ ...diagram, steps: [...steps, { title: `Paso ${steps.length + 1}`, focus }] })
    },
    updateStep: (index, patch) => {
      const { diagram } = get()
      const steps = (diagram.steps ?? []).map((s, i) => (i === index ? { ...s, ...patch } : s))
      commit({ ...diagram, steps }, { coalesceKey: `step:${index}:${Object.keys(patch).join()}` })
    },
    removeStep: (index) => {
      const { diagram } = get()
      commit({ ...diagram, steps: (diagram.steps ?? []).filter((_, i) => i !== index) })
    },
    moveStep: (index, by) => {
      const { diagram } = get()
      const steps = [...(diagram.steps ?? [])]
      const to = index + by
      if (to < 0 || to >= steps.length) return
      ;[steps[index], steps[to]] = [steps[to], steps[index]]
      commit({ ...diagram, steps })
    },

    setLegend: (legend) => {
      const { legend: _old, ...rest } = get().diagram
      commit(legend ? { ...rest, legend } : rest)
    },

    setTheme: (theme) => {
      const { theme: _old, ...rest } = get().diagram
      commit(theme ? { ...rest, theme } : rest)
    },

    setTitle: (title) => {
      const { title: _old, ...rest } = get().diagram
      commit(title ? { ...rest, title } : rest, { coalesceKey: 'title' })
    },

    undo: () => {
      const { past, future, diagram, validSource, selection } = get()
      const previous = past.at(-1)
      if (!previous) return
      set({
        diagram: previous.diagram,
        source: previous.source,
        validSource: previous.source,
        issues: [],
        past: past.slice(0, -1),
        future: [{ diagram, source: validSource }, ...future],
        lastEdit: null,
        selection: clampSelection(selection, previous.diagram),
      })
    },

    redo: () => {
      const { past, future, diagram, validSource, selection } = get()
      const next = future[0]
      if (!next) return
      set({
        diagram: next.diagram,
        source: next.source,
        validSource: next.source,
        issues: [],
        past: [...past, { diagram, source: validSource }],
        future: future.slice(1),
        lastEdit: null,
        selection: clampSelection(selection, next.diagram),
      })
    },

    select: (selection) => {
      const current = get().selection
      if (sameSelection(current, selection)) return
      set({ selection })
    },

    updateNode: (id, patch, coalesceKey) => commit(updateNode(get().diagram, id, patch), { coalesceKey }),
    updateEdge: (index, patch, coalesceKey) => commit(updateEdge(get().diagram, index, patch), { coalesceKey }),

    addComponent: (type, center) => {
      const { diagram } = get()
      const info = componentInfo(type)
      const id = uniqueId(diagram, info.name)
      // Containers get an explicit size so they can be resized; components use their type's default.
      const size = isContainer(type) ? { ...info.size } : {}
      const at = { x: center.x - info.size.w / 2, y: center.y - info.size.h / 2 }
      const parent = containerAt(diagram, center)
      const origin = parent ? absoluteBox(diagram, parent)! : { x: 0, y: 0 }
      const node: DiagramNode = {
        id,
        type,
        label: info.name,
        ...(parent ? { in: parent } : {}),
        x: snap(at.x - origin.x),
        y: snap(at.y - origin.y),
        ...size,
      }
      commit(addNode(diagram, node), { selection: { nodes: [id], edges: [] } })
    },

    connect: (from, to) => {
      const { diagram } = get()
      if (from === to) return
      const exists = diagram.edges.some((e) => e.from === from && e.to === to)
      if (exists) return
      const next = addEdge(diagram, { from, to, kind: 'sync' })
      commit(next, { selection: { nodes: [], edges: [next.edges.length - 1] } })
    },

    reconnect: (index, from, to) => {
      if (from === to) return
      commit(reconnectEdge(get().diagram, index, from, to), { selection: { nodes: [], edges: [index] } })
    },

    moveNodes: (moves) => {
      let next = get().diagram
      // The drag already placed them on the grid, on a guide, or freely with Ctrl: keep that, to the pixel.
      for (const move of moves) next = updateNode(next, move.id, { x: Math.round(move.x), y: Math.round(move.y) })
      const moved = withDescendants(next, moves.map((m) => m.id))
      for (const move of moves) {
        const node = next.nodes.find((n) => n.id === move.id)
        // Only the outermost dragged nodes are re-nested; children travel with their container.
        if (!node || (node.in !== undefined && moves.some((m) => m.id === node.in))) continue
        const box = absoluteBox(next, move.id)!
        const center = { x: box.x + box.w / 2, y: box.y + box.h / 2 }
        next = reparent(next, move.id, containerAt(next, center, moved))
      }
      commit(next)
    },

    deleteSelection: () => {
      const { selection } = get()
      get().remove(selection.nodes, selection.edges)
    },

    remove: (nodeIds, edgeIndexes) => {
      if (nodeIds.length === 0 && edgeIndexes.length === 0) return
      // Edge indexes refer to the current list, so edges are removed before nodes.
      const next = removeNodes(removeEdges(get().diagram, edgeIndexes), nodeIds)
      commit(next, { selection: emptySelection })
    },

    copySelection: () => {
      const { diagram, selection } = get()
      if (selection.nodes.length === 0) return null
      return serializeDiagram(extractFragment(diagram, selection.nodes))
    },

    paste: (text) => {
      const parsed = parseDiagram(text)
      if (!parsed.ok || parsed.diagram.nodes.length === 0) return false
      // Pasting the same text again steps further, so copies never pile up on one spot.
      pasteCount = text === lastPasted ? pasteCount + 1 : 1
      lastPasted = text
      const step = 24 * pasteCount
      const { diagram, ids } = insertFragment(get().diagram, parsed.diagram, { x: step, y: step })
      commit(diagram, { selection: { nodes: ids, edges: [] } })
      return true
    },

    duplicate: () => {
      const text = get().copySelection()
      if (text) get().paste(text)
    },

    arrange: (where) => {
      const { diagram, selection } = get()
      commit(arrangeNodes(diagram, selection.nodes, where))
    },

    selectAll: () => set({ selection: { nodes: get().diagram.nodes.map((n) => n.id), edges: get().diagram.edges.map((_, i) => i) } }),

    nudge: (dx, dy) => {
      const { diagram, selection } = get()
      if (selection.nodes.length === 0) return
      const moving = new Set(selection.nodes)
      let next = diagram
      for (const node of diagram.nodes) {
        // Children move with their container.
        if (!moving.has(node.id) || (node.in !== undefined && moving.has(node.in))) continue
        next = updateNode(next, node.id, { x: (node.x ?? 0) + dx, y: (node.y ?? 0) + dy })
      }
      commit(next, { coalesceKey: 'nudge' })
    },

    setView: (view) => set({ view }),
    requestFit: () => set({ fitRequest: get().fitRequest + 1 }),

    autolayout: async () => {
      const { diagram, selection, issues, layingOut } = get()
      if (issues.length > 0 || layingOut || diagram.nodes.length === 0) return
      const selected = selection.nodes.length === 1 ? diagram.nodes.find((n) => n.id === selection.nodes[0]) : undefined
      const scope = selected && isContainer(selected.type) ? selected.id : undefined
      set({ layingOut: true })
      try {
        const next = await layoutDiagram(diagram, scope)
        // Skip the result if the diagram changed while ELK was working.
        if (get().diagram !== diagram) return
        commit(next)
        if (!scope) get().requestFit()
      } finally {
        set({ layingOut: false })
      }
    },
  }
})

function snap(value: number): number {
  return Math.round(value / 8) * 8
}

function sameSelection(a: Selection, b: Selection): boolean {
  return a.nodes.join('\0') === b.nodes.join('\0') && a.edges.join(',') === b.edges.join(',')
}

function clampSelection(selection: Selection, diagram: Diagram): Selection {
  const ids = new Set(diagram.nodes.map((n) => n.id))
  return {
    nodes: selection.nodes.filter((id) => ids.has(id)),
    edges: selection.edges.filter((i) => i < diagram.edges.length),
  }
}

