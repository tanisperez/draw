#!/usr/bin/env node
import { readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { colorTheme, parseDiagram, serializeDiagram } from '@draw/core'
import { check, importFile, layout, render, type RenderOptions } from './commands.ts'
import { serveStdio } from './mcp.ts'

const HELP = `draw: architecture diagrams as code

Usage:
  draw check <file.draw.yml>
  draw render <file.draw.yml> -o <out.svg|out.png|out.drawio|out.mmd> [--theme light|dark|blueprint|print] [--scale 2] [--no-embed] [--legend bottom-left|top-right]
  draw layout <file.draw.yml> [--in <container-id>] [-o <out.draw.yml>]
  draw import <file.drawio|manifests.yaml|docker-compose.yaml|main.tf|folder> [-o <out.draw.yml>]
  draw mcp            MCP server over stdio (render_diagram, validate_diagram, apply_patch, list_components, import_source)
`

const FORMATS: Record<string, RenderOptions['format']> = { '.svg': 'svg', '.png': 'png', '.drawio': 'drawio', '.xml': 'drawio', '.mmd': 'mermaid' }

async function readDiagram(path: string) {
  const source = await readFile(path, 'utf8')
  const parsed = parseDiagram(source)
  if (!parsed.ok) {
    console.error(check(source).lines.join('\n'))
    process.exit(1)
  }
  return { source, diagram: parsed.diagram }
}

async function main(argv: string[]): Promise<number> {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      output: { type: 'string', short: 'o' },
      theme: { type: 'string' },
      scale: { type: 'string', default: '2' },
      'no-embed': { type: 'boolean', default: false },
      legend: { type: 'string' },
      in: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  const [command, file] = positionals
  if (values.help || !command) {
    console.log(HELP)
    return 0
  }
  if (command === 'mcp') {
    await serveStdio()
    return -1
  }
  if (!file) {
    console.error(`Missing file.\n\n${HELP}`)
    return 2
  }

  switch (command) {
    case 'check': {
      const report = check(await readFile(file, 'utf8'))
      ;(report.ok ? console.log : console.error)(report.lines.join('\n'))
      return report.ok ? 0 : 1
    }
    case 'render': {
      const out = values.output
      const format = out ? FORMATS[extname(out).toLowerCase()] : undefined
      if (!out || !format) {
        console.error('Give an output file ending in .svg, .png, .drawio or .mmd with -o.')
        return 2
      }
      const { source, diagram } = await readDiagram(file)
      // The flag wins, then the theme the diagram picks, then light. `theme: neon` only adds the glow.
      const theme = (['light', 'dark', 'blueprint', 'print'] as const).find((t) => t === values.theme) ?? colorTheme(diagram.theme) ?? 'light'
      const legend = values.legend === 'top-right' || values.legend === 'bottom-left' ? values.legend : undefined
      const result = render(diagram, source, { format, theme, scale: Number(values.scale) || 2, embed: !values['no-embed'], legend })
      await writeFile(out, result)
      console.log(`✓ ${out}`)
      return 0
    }
    case 'layout': {
      const { diagram } = await readDiagram(file)
      const target = values.output ?? file
      await writeFile(target, serializeDiagram(await layout(diagram, values.in)))
      console.log(`✓ ${target}${values.in ? ` (contents of ${values.in})` : ''}`)
      return 0
    }
    case 'import': {
      // A folder of manifests is read as one stream of YAML documents.
      const isDir = (await stat(file)).isDirectory()
      const text = isDir
        ? (await Promise.all((await readdir(file)).filter((f) => /\.(ya?ml|tf)$/i.test(f)).sort().map((f) => readFile(join(file, f), 'utf8')))).join('\n---\n')
        : await readFile(file, 'utf8')
      const name = basename(file)
      const { source, report } = await importFile(text, name)
      const target = values.output ?? file.replace(/\/$/, '').replace(/\.(drawio|xml|ya?ml|tf)$/i, '') + '.draw.yml'
      await writeFile(target, source)
      console.log(`${report.join('\n')}\n✓ ${target}`)
      return 0
    }
    default:
      console.error(`Unknown command "${command}".\n\n${HELP}`)
      return 2
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    if (code >= 0) process.exitCode = code
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  },
)
