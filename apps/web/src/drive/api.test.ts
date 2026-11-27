import { afterEach, describe, expect, it, vi } from 'vitest'
import { DRAW_MIME, createFile, multipartBody, saveDecision, updateFile, type DriveFile } from './api.ts'

const file = (headRevisionId: string, version = '9'): DriveFile => ({ id: 'f1', name: 'a.draw.yaml', modifiedTime: '2026-11-27T10:00:00Z', version, headRevisionId })

afterEach(() => vi.unstubAllGlobals())

describe('multipartBody', () => {
  it('puts the metadata first and the YAML second', () => {
    const body = multipartBody({ name: 'a.draw.yaml' }, 'draw: 1\n', 'B')
    expect(body).toBe(`--B\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"a.draw.yaml"}\r\n--B\r\nContent-Type: ${DRAW_MIME}\r\n\r\ndraw: 1\n\r\n--B--\r\n`)
  })
})

describe('saveDecision', () => {
  it('uploads over the revision this copy started from, and stops on another one', () => {
    expect(saveDecision('r7', file('r7'))).toBe('upload')
    expect(saveDecision('r7', file('r8'))).toBe('conflict')
    expect(saveDecision(null, file('r8'))).toBe('upload')
  })

  it('ignores version bumps that do not change the content', () => {
    // Drive raised the version (internal processing) but the content revision is the same.
    expect(saveDecision('r7', file('r7', '42'))).toBe('upload')
  })
})

describe('uploads', () => {
  it('creates in a folder and updates by id with the bearer token', async () => {
    const calls: { url: string; init: RequestInit }[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return new Response(JSON.stringify(file('3')), { status: 200 })
    })
    await createFile('tok', 'a.draw.yaml', 'draw: 1\n', 'folder-1')
    await updateFile('tok', 'f1', 'draw: 1\n')
    expect(calls[0].url).toMatch(/^https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?uploadType=multipart&fields=/)
    expect(calls[0].init.method).toBe('POST')
    expect(String(calls[0].init.body)).toContain('"parents":["folder-1"]')
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
    expect(calls[1].url).toMatch(/\/upload\/drive\/v3\/files\/f1\?uploadType=multipart/)
    expect(calls[1].init.method).toBe('PATCH')
  })

  it('turns Drive errors into readable messages', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: { message: 'Insufficient Permission' } }), { status: 403, statusText: 'Forbidden' }))
    await expect(updateFile('tok', 'f1', 'x')).rejects.toThrow('Insufficient Permission')
  })
})
