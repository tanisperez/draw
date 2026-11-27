import elkModule from 'elkjs/lib/elk.bundled.js'
import {
  applyLayout,
  exportDrawio,
  exportMermaid,
  generateFromCompose,
  generateFromKubernetes,
  generateFromTerraform,
  importDrawio,
  isCompose,
  isDrawio,
  isTerraform,
  THEMES,
  lintDiagram,
  parseDiagram,
  renderSvg,
  serializeDiagram,
  toLayoutGraph,
  type Diagram,
  type LayoutGraph,
  type ThemeId,
} from '@draw/core'
import { svgToPng } from './png.ts'

export interface CheckReport {
  ok: boolean
  lines: string[]
  diagram?: Diagram
}

/** Validation and warnings with line numbers, as `draw check` prints them. */
export function check(source: string): CheckReport {
  const result = parseDiagram(source)
  if (!result.ok) {
    return { ok: false, lines: result.issues.map((i) => `✗ ${i.message}${i.line ? ` (line ${i.line})` : ''}`) }
  }
  const d = result.diagram
  const warnings = lintDiagram(d)
  const lineOf = (path: (string | number)[]) => {
    // The YAML is ours to search: find the "- id:" or "- from:" line of the item.
    const lines = source.split('\n')
    if (path[0] === 'nodes') {
      const id = d.nodes[path[1] as number].id
      const i = lines.findIndex((l) => new RegExp(`^\\s*-\\s*id:\\s*${id}\\s*$`).test(l))
      return i >= 0 ? i + 1 : undefined
    }
    return undefined
  }
  return {
    ok: true,
    diagram: d,
    lines: [
      `✓ ${d.nodes.length} nodes · ${d.edges.length} edges · 0 errors`,
      ...warnings.map((w) => {
        const line = lineOf(w.path)
        return `⚠ ${w.message}${line ? ` (line ${line})` : ''}`
      }),
    ],
  }
}

export interface RenderOptions {
  format: 'svg' | 'png' | 'drawio' | 'mermaid'
  theme: ThemeId
  scale: number
  embed: boolean
  legend?: 'bottom-left' | 'top-right'
}

/** The diagram in another format: SVG and PNG images, or draw.io and Mermaid text. */
export function render(diagram: Diagram, source: string, options: RenderOptions): string | Uint8Array {
  if (options.format === 'drawio') return exportDrawio(diagram)
  if (options.format === 'mermaid') return exportMermaid(diagram)
  const svg = renderSvg(diagram, {
    paint: THEMES[options.theme].paint,
    embedSource: options.embed && options.format === 'svg' ? source : undefined,
    animations: options.format === 'svg',
    legend: options.legend ?? diagram.legend,
  })
  return options.format === 'png' ? svgToPng(svg, options.scale) : svg
}

// elkjs is CommonJS; under Node's ESM interop its class may sit one `default` deeper.
const ELK = ((elkModule as unknown as { default?: unknown }).default ?? elkModule) as new () => { layout(graph: unknown): Promise<unknown> }

/** Arranges the diagram (or a container's contents) with ELK, in process. */
export async function layout(diagram: Diagram, scope?: string): Promise<Diagram> {
  const result = await new ELK().layout(toLayoutGraph(diagram, scope) as never)
  return applyLayout(diagram, result as unknown as LayoutGraph, scope)
}

/**
 * Converts a draw.io file, Kubernetes manifests, a docker-compose file or Terraform to
 * Draw YAML, with a short report. Generated diagrams are arranged with ELK.
 */
export async function importFile(text: string, fileName: string): Promise<{ source: string; report: string[] }> {
  if (!isDrawio(text) && !/\.(drawio|xml)$/i.test(fileName)) {
    const generated = isTerraform(text)
      ? generateFromTerraform(text)
      : isCompose(text)
        ? generateFromCompose(text)
      : generateFromKubernetes(text, { groupByNamespace: true, hideSecrets: true, includeConfigMaps: true })
    const title = fileName.replace(/\.(ya?ml|tf)$/i, '').replace(/[^\w-]+/g, '-')
    const arranged = await layout({ ...generated.diagram, title })
    return {
      source: serializeDiagram(arranged),
      report: [`✓ ${generated.resources} resources → ${arranged.nodes.length} nodes, ${arranged.edges.length} edges`, ...(generated.skipped ? [`  ${generated.skipped} skipped (Secrets and unknown kinds or resource types)`] : [])],
    }
  }
  const { diagram, report } = await importDrawio(text, fileName)
  return {
    source: serializeDiagram(diagram),
    report: [
      `✓ ${report.elements} elements → ${report.converted} nodes, ${report.edges} edges`,
      ...(report.containers ? [`  ${report.containers} containers kept with their nesting`] : []),
      ...(report.unmapped ? [`⚠ ${report.unmapped} shapes with no equivalent, imported as a service box`] : []),
      ...(report.images ? [`⚠ ${report.images} embedded images skipped`] : []),
      ...(report.skippedEdges ? [`⚠ ${report.skippedEdges} edges without both ends skipped`] : []),
      ...(report.pages > 1 ? [`⚠ only the first of ${report.pages} pages was imported`] : []),
    ],
  }
}
