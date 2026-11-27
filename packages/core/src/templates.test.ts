import { describe, expect, it } from 'vitest'
import { parseDiagram, templates } from './index.ts'

describe('templates', () => {
  it.each(templates.map((t) => [t.id, t.source]))('%s is a valid diagram', (_id, source) => {
    const result = parseDiagram(source)
    expect(result.ok ? [] : result.issues).toEqual([])
  })

  it('has the six starting points of the design', () => {
    expect(templates).toHaveLength(6)
  })
})
