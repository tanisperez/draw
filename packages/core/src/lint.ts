import { isContainer } from './catalog.ts'
import type { Diagram } from './schema.ts'

export interface DiagramWarning {
  message: string
  /** Node or edge the warning is about. */
  path: (string | number)[]
}

/** Things that are valid but probably unintended, such as components nothing connects to. */
export function lintDiagram(diagram: Diagram): DiagramWarning[] {
  const warnings: DiagramWarning[] = []
  const linked = new Set(diagram.edges.flatMap((e) => [e.from, e.to]))
  diagram.nodes.forEach((node, i) => {
    if (!isContainer(node.type) && !linked.has(node.id)) warnings.push({ message: `"${node.id}" has no connections`, path: ['nodes', i] })
  })
  const seen = new Set<string>()
  diagram.edges.forEach((edge, i) => {
    if (edge.from === edge.to) warnings.push({ message: `edge ${edge.from} -> ${edge.to} connects a node to itself`, path: ['edges', i] })
    const key = `${edge.from}>${edge.to}`
    if (seen.has(key)) warnings.push({ message: `edge ${edge.from} -> ${edge.to} is repeated`, path: ['edges', i] })
    seen.add(key)
  })
  return warnings
}
