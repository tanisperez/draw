import { z } from 'zod'
import type { DiagramIssue } from '@draw/core'

/**
 * Parser and validation errors in Spanish for the editor. Core keeps them in
 * English for the CLI and the MCP server; here Zod uses its Spanish locale, and
 * YAML codes and core's own messages are translated.
 */
z.config(z.locales.es())

const YAML: Record<string, string> = {
  BAD_INDENT: 'Sangría incorrecta: los elementos de un mismo nivel deben empezar en la misma columna',
  MISSING_CHAR: 'Falta un carácter de cierre (comillas, corchete o llave)',
  BLOCK_AS_IMPLICIT_KEY: 'No se puede abrir un bloque en la misma línea que su clave',
  MULTILINE_IMPLICIT_KEY: 'Una clave no puede ocupar varias líneas',
  DUPLICATE_KEY: 'Clave repetida',
  TAB_AS_INDENT: 'No se pueden usar tabuladores para sangrar; usa espacios',
  UNEXPECTED_TOKEN: 'Carácter inesperado',
  BAD_SCALAR_START: 'Un valor no puede empezar con ese carácter; ponlo entre comillas',
  BLOCK_IN_FLOW: 'No se puede usar un bloque dentro de [ ] o { }',
  MISSING_CHAR_FLOW: 'Falta cerrar [ ] o { }',
}

const OWN: [RegExp, (...groups: string[]) => string][] = [
  [/^unknown node "(.+)"$/, (id) => `No existe el nodo «${id}»`],
  [/^unknown container "(.+)"$/, (id) => `No existe el contenedor «${id}»`],
  [/^duplicate node id "(.+)"$/, (id) => `El id «${id}» está repetido`],
  [/^ids may only use/, () => 'Los ids solo pueden tener letras, números, «_» y «-»'],
]

/** The issue's message in Spanish, with the field it is about when there is one. */
export function issueMessage(issue: DiagramIssue): string {
  if (issue.code && issue.code !== 'schema') return YAML[issue.code] ?? 'Error de sintaxis YAML'
  for (const [pattern, text] of OWN) {
    const match = pattern.exec(issue.message)
    if (match) return text(...match.slice(1))
  }
  const field = [...issue.path].reverse().find((p): p is string => typeof p === 'string')
  return field ? `${issue.message} (en «${field}»)` : issue.message
}
