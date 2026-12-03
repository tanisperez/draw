import { useEffect } from 'react'
import { useEditor } from './store.ts'
import { openFile, saveFile, useDocument } from './document.ts'
import { saveToDrive } from './drive/sync.ts'
import { setCodeOpen, togglePanel, useUi } from './ui.ts'

/** Text fields, menus and dialogs keep their own keys; canvas shortcuts stay out of them. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.closest('[role="dialog"], [role="menu"], [role="listbox"]')) return true
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/** Editor-wide keyboard shortcuts. Text fields keep their own undo and delete. */
export function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      // File shortcuts work everywhere, also while typing.
      if (mod && key === 's') {
        event.preventDefault()
        // A document linked to Drive saves there; Save as always asks for a local file.
        if (useDocument.getState().drive && !event.shiftKey) void saveToDrive()
        else void saveFile(event.shiftKey)
        return
      }
      if (mod && key === 'k') {
        event.preventDefault()
        useUi.setState((ui) => ({ paletteOpen: !ui.paletteOpen, paletteAddAt: null }))
        return
      }
      if (mod && event.altKey && event.code === 'KeyH') {
        event.preventDefault()
        useUi.setState({ historyOpen: true })
        return
      }
      if (mod && key === 'o') {
        event.preventDefault()
        void openFile()
        return
      }
      if (isTyping(event.target)) return
      const editor = useEditor.getState()
      if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) editor.redo()
        else editor.undo()
      } else if (mod && key === 'y') {
        event.preventDefault()
        editor.redo()
      } else if (mod && key === 'd') {
        event.preventDefault()
        editor.duplicate()
      } else if (mod && (event.code === 'BracketRight' || event.code === 'BracketLeft')) {
        // By key position, so it works on keyboards where the brackets need AltGr.
        event.preventDefault()
        const up = event.code === 'BracketRight'
        editor.arrange(event.shiftKey ? (up ? 'front' : 'back') : up ? 'forward' : 'backward')
      } else if (mod && key === 'a') {
        event.preventDefault()
        editor.selectAll()
      } else if (!mod && (event.key === 'F2' || event.key === 'Enter') && editor.selection.nodes.length === 1 && editor.issues.length === 0) {
        event.preventDefault()
        useUi.setState({ editingNode: editor.selection.nodes[0] })
      } else if (event.key === 'Escape') {
        editor.select({ nodes: [], edges: [] })
      } else if (event.key.startsWith('Arrow') && !event.altKey) {
        // Ctrl moves pixel by pixel; Shift moves four grid steps.
        event.preventDefault()
        const step = mod ? 1 : event.shiftKey ? 32 : 8
        const [dx, dy] = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key] ?? [0, 0]
        editor.nudge(dx, dy)
      } else if (event.altKey && !mod && (event.code === 'Digit1' || event.code === 'Digit2')) {
        event.preventDefault()
        togglePanel(event.code === 'Digit1' ? 'library' : 'inspector')
      } else if (event.altKey && !mod && event.code === 'KeyY') {
        event.preventDefault()
        setCodeOpen(!useUi.getState().codeOpen)
      } else if (event.altKey && !mod && event.code === 'KeyP') {
        event.preventDefault()
        useUi.setState({ presenting: 0 })
      } else if (event.altKey && !mod && event.code === 'KeyL') {
        event.preventDefault()
        void editor.autolayout()
      } else if (!mod && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault()
        editor.deleteSelection()
      }
    }
    // Native clipboard events: no permission prompt, and text pastes from other apps work too.
    const onCopy = (event: ClipboardEvent) => {
      if (isTyping(event.target)) return
      const text = useEditor.getState().copySelection()
      if (!text) return
      event.preventDefault()
      event.clipboardData?.setData('text/plain', text)
    }
    const onCut = (event: ClipboardEvent) => {
      onCopy(event)
      if (event.defaultPrevented) useEditor.getState().deleteSelection()
    }
    const onPaste = (event: ClipboardEvent) => {
      if (isTyping(event.target)) return
      const text = event.clipboardData?.getData('text/plain')
      if (text && useEditor.getState().paste(text)) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('copy', onCopy)
    window.addEventListener('cut', onCut)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('copy', onCopy)
      window.removeEventListener('cut', onCut)
      window.removeEventListener('paste', onPaste)
    }
  }, [])
}
