import { useEffect } from 'react'
import { useEditor } from './store.ts'
import { openFile, saveFile } from './document.ts'
import { useUi } from './ui.ts'

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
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
        void saveFile(event.shiftKey)
        return
      }
      if (mod && key === 'k') {
        event.preventDefault()
        useUi.setState((ui) => ({ paletteOpen: !ui.paletteOpen }))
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
      } else if (event.altKey && !mod && event.code === 'KeyL') {
        event.preventDefault()
        void editor.autolayout()
      } else if (!mod && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault()
        editor.deleteSelection()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
