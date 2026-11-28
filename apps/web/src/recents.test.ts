import { describe, expect, it } from 'vitest'
import { LIMIT, mergeDriveFiles, relativeTime, sortRecents, upsertRecent, type Recent, type RecentInput } from './recents.ts'

const file = (name: string): RecentInput => ({ kind: 'file', name, title: name, source: `draw: 1\ntitle: ${name}\n` })

describe('upsertRecent', () => {
  it('puts a new entry first', () => {
    const list = upsertRecent(upsertRecent([], file('a'), 1), file('b'), 2)
    expect(list.map((r) => r.key)).toEqual(['file:b', 'file:a'])
  })

  it('moves an existing entry to the front and keeps its pin', () => {
    let list = upsertRecent(upsertRecent([], file('a'), 1), file('b'), 2)
    list = list.map((r) => (r.key === 'file:a' ? { ...r, pinned: true } : r))
    list = upsertRecent(list, { ...file('a'), source: 'changed' }, 3)
    expect(list.map((r) => r.key)).toEqual(['file:a', 'file:b'])
    expect(list[0]).toMatchObject({ pinned: true, source: 'changed', at: 3 })
  })

  it('tells Drive files apart by id, not by name', () => {
    const drive = (id: string): RecentInput => ({ kind: 'drive', driveId: id, name: 'same.draw.yml', title: 'same', source: '' })
    expect(upsertRecent(upsertRecent([], drive('1'), 1), drive('2'), 2)).toHaveLength(2)
  })

  it('drops the oldest unpinned entries over the limit, never pinned ones', () => {
    let list: Recent[] = upsertRecent([], file('pinned'), 0).map((r) => ({ ...r, pinned: true }))
    for (let i = 1; i <= LIMIT + 5; i++) list = upsertRecent(list, file(`f${i}`), i)
    expect(list.filter((r) => !r.pinned)).toHaveLength(LIMIT)
    expect(list.some((r) => r.key === 'file:pinned')).toBe(true)
    expect(list.some((r) => r.key === 'file:f1')).toBe(false)
  })
})

describe('sortRecents', () => {
  it('orders by the last time each entry was used', () => {
    const list = [upsertRecent([], file('old'), 1)[0], upsertRecent([], file('new'), 5)[0]]
    expect(sortRecents(list).map((r) => r.name)).toEqual(['new', 'old'])
  })
})

describe('mergeDriveFiles', () => {
  it('adds Drive files not seen here yet, without a source, in date order', () => {
    const local = upsertRecent([], { kind: 'drive', driveId: 'a', name: 'a.draw.yml', title: 'A', source: 'draw: 1\n' }, Date.parse('2026-11-20T00:00:00Z'))
    const merged = mergeDriveFiles(local, [
      { id: 'a', name: 'a.draw.yml', modifiedTime: '2026-11-25T00:00:00Z' },
      { id: 'b', name: 'b.draw.yml', modifiedTime: '2026-11-26T00:00:00Z' },
    ])
    expect(merged.map((r) => r.key)).toEqual(['drive:b', 'drive:a'])
    expect(merged[0]).toMatchObject({ title: 'b', source: '' })
    expect(merged[1].source).toBe('draw: 1\n')
  })
})

describe('relativeTime', () => {
  const now = Date.parse('2026-11-28T12:00:00Z')
  it('reads like the design', () => {
    expect(relativeTime(now - 2 * 3_600_000, now)).toBe('hace 2 horas')
    expect(relativeTime(now - 30 * 3_600_000, now)).toBe('ayer')
    expect(relativeTime(now - 8 * 86_400_000, now)).toBe('hace 1 semana')
    expect(relativeTime(now - 5000, now)).toBe('ahora mismo')
  })
})
