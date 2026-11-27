import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { sampleDiagram } from '@pianta/core'
import { createServer } from './mcp.ts'

async function connect() {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '1.0.0' })
  await Promise.all([createServer().connect(serverSide), client.connect(clientSide)])
  return client
}

type Content = { type: string; text?: string; data?: string; mimeType?: string }[]

describe('MCP server', () => {
  it('exposes the five tools from the design', async () => {
    const client = await connect()
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual(['apply_patch', 'import_source', 'list_components', 'render_diagram', 'validate_diagram'])
  })

  it('validates, renders, patches and lists', async () => {
    const client = await connect()
    const dir = await mkdtemp(join(tmpdir(), 'pianta-'))
    const path = join(dir, 'demo.pianta.yaml')
    await writeFile(path, sampleDiagram)

    const valid = await client.callTool({ name: 'validate_diagram', arguments: { path } })
    expect((valid.content as Content)[0].text).toContain('6 nodes · 4 edges · 0 errors')

    const image = await client.callTool({ name: 'render_diagram', arguments: { path } })
    expect((image.content as Content)[0]).toMatchObject({ type: 'image', mimeType: 'image/png' })

    const patched = await client.callTool({
      name: 'apply_patch',
      arguments: { path, ops: [{ op: 'add_node', node: { id: 'redis', type: 'data.cache', x: 880, y: 480 } }, { op: 'add_edge', edge: { from: 'pedidos', to: 'redis', kind: 'data' } }] },
    })
    expect(patched.isError).toBeFalsy()
    expect(await readFile(path, 'utf8')).toContain('id: redis')

    const broken = await client.callTool({ name: 'apply_patch', arguments: { path, ops: [{ op: 'remove_node', id: 'ghost' }] } })
    expect(broken.isError).toBe(true)

    const list = await client.callTool({ name: 'list_components', arguments: { query: 'kafka' } })
    expect((list.content as Content)[0].text).toContain('msg.stream')
  })
})
