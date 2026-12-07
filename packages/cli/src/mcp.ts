import { readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { CATEGORIES, Patch, applyPatch, catalog, colorTheme, parseDiagram, serializeDiagram } from '@draw/core'
import { check, importFile, render } from './commands.ts'

/**
 * MCP server from the "Hecho para Claude Code" part of the design: five tools
 * so an agent can draw, check and fix diagrams, and see what it drew.
 */
export function createServer(): McpServer {
  const server = new McpServer({ name: 'draw', version: '0.1.0' })
  const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] })
  const failure = (value: string) => ({ content: [{ type: 'text' as const, text: value }], isError: true })

  /** The diagram from inline YAML or a file path; exactly one must be given. */
  const load = async (args: { path?: string; source?: string }) => {
    if (args.source !== undefined) return args.source
    if (args.path !== undefined) return readFile(args.path, 'utf8')
    throw new Error('Pass either "path" or "source".')
  }
  const input = {
    path: z.string().optional().describe('Path to a .draw.yml file'),
    source: z.string().optional().describe('Draw YAML, instead of a path'),
  }

  server.registerTool(
    'render_diagram',
    {
      title: 'Render a diagram',
      description: 'Renders a Draw diagram to PNG (to look at it) or SVG. Returns the image, so the result can be checked and corrected.',
      inputSchema: {
        ...input,
        format: z.enum(['png', 'svg']).default('png'),
        theme: z.enum(['light', 'dark', 'blueprint', 'print']).optional().describe('Defaults to the theme the diagram sets, else light. A diagram with theme: neon glows in any of them.'),
      },
    },
    async (args) => {
      try {
        const source = await load(args)
        const parsed = parseDiagram(source)
        if (!parsed.ok) return failure(check(source).lines.join('\n'))
        const out = render(parsed.diagram, source, { format: args.format, theme: args.theme ?? colorTheme(parsed.diagram.theme) ?? 'light', scale: 1.5, embed: true })
        if (typeof out === 'string') return text(out)
        return { content: [{ type: 'image' as const, data: Buffer.from(out).toString('base64'), mimeType: 'image/png' }] }
      } catch (error) {
        return failure(String(error instanceof Error ? error.message : error))
      }
    },
  )

  server.registerTool(
    'validate_diagram',
    {
      title: 'Validate a diagram',
      description: 'Checks a Draw diagram. Returns errors and warnings with line numbers.',
      inputSchema: input,
    },
    async (args) => {
      try {
        const report = check(await load(args))
        return report.ok ? text(report.lines.join('\n')) : failure(report.lines.join('\n'))
      } catch (error) {
        return failure(String(error instanceof Error ? error.message : error))
      }
    },
  )

  server.registerTool(
    'apply_patch',
    {
      title: 'Apply small changes',
      description:
        'Applies operations to a .draw.yml file without rewriting it by hand: add_node, update_node, remove_node, add_edge, update_edge, remove_edge, set_title. Edges are addressed by {from, to}. Writes the file and returns the summary.',
      inputSchema: { path: z.string().describe('Path to the .draw.yml file to change'), ops: Patch },
    },
    async ({ path, ops }) => {
      try {
        const parsed = parseDiagram(await readFile(path, 'utf8'))
        if (!parsed.ok) return failure(`The file has errors; fix them first:\n${parsed.issues.map((i) => i.message).join('\n')}`)
        const result = applyPatch(parsed.diagram, ops)
        if (!result.ok) return failure(result.error)
        const source = serializeDiagram(result.diagram)
        await writeFile(path, source)
        return text(`Saved ${basename(path)}.\n${check(source).lines.join('\n')}`)
      } catch (error) {
        return failure(String(error instanceof Error ? error.message : error))
      }
    },
  )

  server.registerTool(
    'list_components',
    {
      title: 'List components',
      description: 'Lists the component types (icons and shapes) with their ids, by category. Optionally filtered by a search text.',
      inputSchema: { query: z.string().optional().describe('Filter by name, id or product name, such as "kafka"') },
    },
    async ({ query }) => {
      const q = query?.toLowerCase().trim()
      const lines: string[] = []
      for (const category of CATEGORIES) {
        const items = catalog.filter(
          (c) => c.category === category.id && (!q || [c.id, c.name, ...c.keywords].some((t) => t.toLowerCase().includes(q))),
        )
        if (items.length === 0) continue
        lines.push(`## ${category.name}`)
        for (const c of items) lines.push(`- ${c.id}: ${c.name}${c.container ? ' (container)' : ''}${c.keywords.length ? ` [${c.keywords.join(', ')}]` : ''}`)
      }
      return text(lines.join('\n') || 'No components match.')
    },
  )

  server.registerTool(
    'import_source',
    {
      title: 'Import from another tool',
      description: 'Converts a draw.io file (.drawio or .xml), Kubernetes or OpenShift manifests, a docker-compose file or Terraform (.tf) to Draw YAML. Returns the YAML and a report; writes it when "output" is given.',
      inputSchema: { path: z.string().describe('Path to the file to import'), output: z.string().optional().describe('Where to write the .draw.yml') },
    },
    async ({ path, output }) => {
      try {
        const { source, report } = await importFile(await readFile(path, 'utf8'), basename(path))
        if (output) await writeFile(output, source)
        return text(`${report.join('\n')}${output ? `\nSaved ${output}.` : ''}\n\n${source}`)
      } catch (error) {
        return failure(String(error instanceof Error ? error.message : error))
      }
    },
  )

  return server
}

export async function serveStdio(): Promise<void> {
  await createServer().connect(new StdioServerTransport())
}
