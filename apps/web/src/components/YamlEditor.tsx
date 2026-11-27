import { useEffect, useRef } from 'react'
import { Annotation, EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { HighlightStyle, syntaxHighlighting, indentUnit, bracketMatching } from '@codemirror/language'
import { yaml } from '@codemirror/lang-yaml'
import { linter, lintGutter, type Diagnostic } from '@codemirror/lint'
import { tags } from '@lezer/highlight'
import { useEditor } from '../store.ts'
import { issueMessage } from '../issues.ts'

/** Marks transactions that mirror the store, so they are not sent back to it. */
const externalSync = Annotation.define<boolean>()

/** Colors come from the Telaio CSS variables, so the editor follows the light and dark themes. */
const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '12.5px', backgroundColor: 'transparent', color: 'var(--fg)' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '19px' },
  '.cm-content': { caretColor: 'var(--accent)', padding: '6px 0' },
  '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--fg-subtle)', border: 'none' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 12px', minWidth: '32px' },
  '.cm-activeLine': { backgroundColor: 'var(--hover)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--fg-muted)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--accent-subtle) !important' },
  '.cm-tooltip': { backgroundColor: 'var(--overlay)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', color: 'var(--fg)' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--danger)' },
  '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy var(--danger)' },
})

const highlight = HighlightStyle.define([
  { tag: [tags.propertyName, tags.definition(tags.propertyName)], color: 'var(--accent-text)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--fg)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--warning)' },
  { tag: tags.comment, color: 'var(--fg-subtle)', fontStyle: 'italic' },
  { tag: [tags.punctuation, tags.separator, tags.squareBracket, tags.brace], color: 'var(--fg-subtle)' },
  { tag: [tags.keyword, tags.meta], color: 'var(--info)' },
])

/** Turns the parser issues into CodeMirror diagnostics on their lines. */
const issuesLinter = linter(
  (view) => {
    const { issues, source } = useEditor.getState()
    if (view.state.doc.toString() !== source) return []
    return issues.map((issue): Diagnostic => {
      const line = view.state.doc.line(Math.min(Math.max(issue.line ?? 1, 1), view.state.doc.lines))
      return { from: line.from, to: line.to, severity: 'error', message: issueMessage(issue) }
    })
  },
  { delay: 150 },
)

export function YamlEditor() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const state = EditorState.create({
      doc: useEditor.getState().source,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        drawSelection(),
        history(),
        bracketMatching(),
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        yaml(),
        syntaxHighlighting(highlight),
        theme,
        lintGutter(),
        issuesLinter,
        EditorView.contentAttributes.of({ 'aria-label': 'Código YAML del diagrama', spellcheck: 'false' }),
        EditorView.updateListener.of((update) => {
          if (!update.docChanged) return
          // Only user edits go back to the store; external syncs are marked below.
          if (update.transactions.some((tr) => tr.annotation(externalSync))) return
          useEditor.getState().setSource(update.state.doc.toString())
        }),
      ],
    })
    const editor = new EditorView({ state, parent: host.current! })

    // Canvas, inspector, undo and file loads change the source: mirror them here.
    const unsubscribe = useEditor.subscribe((s, prev) => {
      if (s.source === prev.source) return
      const current = editor.state.doc.toString()
      if (current === s.source) return
      const head = Math.min(editor.state.selection.main.head, s.source.length)
      editor.dispatch({
        changes: { from: 0, to: current.length, insert: s.source },
        selection: { anchor: head },
        annotations: externalSync.of(true),
      })
    })
    return () => {
      unsubscribe()
      editor.destroy()
    }
  }, [])

  return <div className="codepanel-editor" ref={host} />
}
