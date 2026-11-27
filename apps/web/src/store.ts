import { create } from 'zustand'
import {
  parseDiagram,
  sampleDiagram,
  serializeDiagram,
  type Diagram,
  type DiagramIssue,
  type DiagramNode,
} from '@pianta/core'

interface EditorState {
  /** YAML text shown in the code panel. */
  source: string
  /** Last valid diagram. It stays on screen while the source has errors. */
  diagram: Diagram
  issues: DiagramIssue[]
  selectedId: string | null
  /** Replaces the source from the code panel and re-parses it. */
  setSource: (source: string) => void
  /** Applies a change made on the canvas or the inspector and rewrites the source. */
  updateNode: (id: string, patch: Partial<DiagramNode>) => void
  select: (id: string | null) => void
}

const initial = parseDiagram(sampleDiagram)
if (!initial.ok) throw new Error('The sample diagram must be valid')

export const useEditor = create<EditorState>()((set, get) => ({
  source: sampleDiagram,
  diagram: initial.diagram,
  issues: [],
  selectedId: null,
  setSource: (source) => {
    const result = parseDiagram(source)
    set(result.ok ? { source, diagram: result.diagram, issues: [] } : { source, issues: result.issues })
  },
  updateNode: (id, patch) => {
    const { diagram, issues } = get()
    // While the source has errors, rewriting it from the last valid diagram would lose the user's text.
    if (issues.length > 0) return
    const next: Diagram = {
      ...diagram,
      nodes: diagram.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)),
    }
    set({ diagram: next, source: serializeDiagram(next), issues: [] })
  },
  select: (selectedId) => set({ selectedId }),
}))
