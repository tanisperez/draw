import { isContainer } from './catalog.ts'
import { nodeSize, visibleEdges, type Point } from './geometry.ts'
import type { Diagram } from './schema.ts'

/**
 * Bridge to the ELK layout engine. Core only builds the input graph and
 * applies the result, so it stays free of the engine and of workers: the web
 * app runs ELK in a Web Worker, a CLI can run it in process.
 */

/** The subset of the ELK JSON graph format used here. */
export interface LayoutGraph {
  id: string
  layoutOptions?: Record<string, string>
  x?: number
  y?: number
  width?: number
  height?: number
  children?: LayoutGraph[]
  edges?: { id: string; sources: string[]; targets: string[] }[]
}

const ROOT = '__root__'
/** Room at the top of a container for its label. */
const CONTAINER_PADDING = '[top=48,left=24,bottom=24,right=24]'

const baseOptions: Record<string, string> = {
  'elk.algorithm': 'layered',
  'elk.direction': 'RIGHT',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  'elk.layered.spacing.nodeNodeBetweenLayers': '88',
  'elk.spacing.nodeNode': '40',
  'elk.spacing.componentComponent': '64',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
}

/**
 * Builds the layout input. With `scope`, only that container's contents are
 * arranged (the container itself keeps its place and grows to fit).
 */
export function toLayoutGraph(diagram: Diagram, scope?: string): LayoutGraph {
  const childrenOf = new Map<string | undefined, string[]>()
  for (const node of diagram.nodes) {
    const list = childrenOf.get(node.in) ?? []
    list.push(node.id)
    childrenOf.set(node.in, list)
  }
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]))
  const included = new Set<string>()

  const build = (id: string): LayoutGraph => {
    included.add(id)
    const node = byId.get(id)!
    const kids = childrenOf.get(id) ?? []
    if (isContainer(node.type) && !node.collapsed) {
      return {
        id,
        layoutOptions: { 'elk.padding': CONTAINER_PADDING },
        children: kids.map(build),
        // An empty container keeps its size.
        ...(kids.length === 0 ? { width: nodeSize(node).w, height: nodeSize(node).h } : {}),
      }
    }
    const size = nodeSize(node)
    return { id, width: size.w, height: size.h }
  }

  const top = childrenOf.get(scope) ?? []
  const root: LayoutGraph = {
    id: ROOT,
    layoutOptions: { ...baseOptions, ...(scope ? { 'elk.padding': CONTAINER_PADDING } : {}) },
    children: top.map(build),
  }
  // Edges into collapsed containers attach to the container, as on screen.
  root.edges = visibleEdges(diagram)
    .map((edge) => ({ id: `e${edge.index}`, sources: [edge.from], targets: [edge.to] }))
    .filter((e) => included.has(e.sources[0]) && included.has(e.targets[0]))
  return root
}

/** Writes the computed positions (and container sizes) back into the diagram. */
export function applyLayout(diagram: Diagram, result: LayoutGraph, scope?: string): Diagram {
  // Positions and sizes land on the editor's 8 px grid.
  const snap = (v: number | undefined) => Math.round((v ?? 0) / 8) * 8
  // Sizes round up, so a container never ends up smaller than its contents.
  const snapUp = (v: number | undefined) => Math.ceil((v ?? 0) / 8) * 8
  const placed = new Map<string, { at: Point; w?: number; h?: number }>()
  const walk = (graph: LayoutGraph) => {
    for (const child of graph.children ?? []) {
      placed.set(child.id, {
        at: { x: snap(child.x), y: snap(child.y) },
        ...(child.children && child.children.length > 0 ? { w: snapUp(child.width), h: snapUp(child.height) } : {}),
      })
      walk(child)
    }
  }
  walk(result)
  let nodes = diagram.nodes.map((node) => {
    const p = placed.get(node.id)
    if (!p) return node
    return { ...node, x: p.at.x, y: p.at.y, ...(p.w !== undefined ? { w: p.w, h: p.h } : {}) }
  })
  if (scope) {
    // The arranged container grows (or shrinks) to its new contents.
    const w = snapUp(result.width)
    const h = snapUp(result.height)
    nodes = nodes.map((node) => (node.id === scope && w > 0 && h > 0 ? { ...node, w, h } : node))
  }
  return { ...diagram, nodes }
}
