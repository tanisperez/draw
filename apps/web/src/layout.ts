import ELK from 'elkjs/lib/elk-api.js'
import workerUrl from 'elkjs/lib/elk-worker.min.js?url'
import { applyLayout, toLayoutGraph, type Diagram, type LayoutGraph } from '@pianta/core'

let elk: InstanceType<typeof ELK> | undefined

/** Runs ELK in a Web Worker, so large diagrams never block the editor. */
export async function layoutDiagram(diagram: Diagram, scope?: string): Promise<Diagram> {
  elk ??= new ELK({ workerUrl })
  const result = await elk.layout(toLayoutGraph(diagram, scope) as never)
  return applyLayout(diagram, result as unknown as LayoutGraph, scope)
}
