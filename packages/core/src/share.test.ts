import { describe, expect, it } from 'vitest'
import { decodeShareFragment, encodeShareFragment, sampleDiagram } from './index.ts'

describe('share fragments', () => {
  it('round-trips the source and stays URL safe', async () => {
    const fragment = await encodeShareFragment(sampleDiagram)
    expect(fragment).toMatch(/^d=[A-Za-z0-9_-]+$/)
    expect(fragment.length).toBeLessThan(sampleDiagram.length)
    expect(await decodeShareFragment(`#${fragment}`)).toBe(sampleDiagram)
  })

  it('ignores other fragments and broken data', async () => {
    expect(await decodeShareFragment('#section')).toBeUndefined()
    expect(await decodeShareFragment('#d=@@@')).toBeUndefined()
  })
})
