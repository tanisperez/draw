import { describe, expect, it } from 'vitest'
import { parseDiagram } from '@draw/core'
import { issueMessage } from './issues.ts'

const first = (source: string) => {
  const result = parseDiagram(source)
  if (result.ok) throw new Error('expected errors')
  return issueMessage(result.issues[0])
}

describe('issueMessage', () => {
  it('translates core messages', () => {
    expect(first('draw: 1\nnodes:\n  - id: a\n    type: x\nedges:\n  - from: a\n    to: b\n')).toBe('No existe el nodo «b»')
  })

  it('uses the Spanish Zod messages and names the field', () => {
    expect(first('draw: 1\nnodes:\n  - id: a\n')).toMatch(/^Entrada inválida.*\(en «type»\)$/)
  })

  it('translates YAML syntax errors by code', () => {
    expect(first('draw: 1\nnodes: [\n')).toBe('Sangría incorrecta: los elementos de un mismo nivel deben empezar en la misma columna')
    expect(first('title: "abc\n')).toBe('Falta un carácter de cierre (comillas, corchete o llave)')
  })
})
