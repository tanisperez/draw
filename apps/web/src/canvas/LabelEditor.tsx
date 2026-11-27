import { useState, type KeyboardEvent } from 'react'
import { componentInfo, type DiagramNode } from '@draw/core'
import { useEditor } from '../store.ts'
import { useUi } from '../ui.ts'

/**
 * In-place title editing, opened by double click, F2 or Enter on a node.
 * Enter or leaving the field saves; Escape cancels.
 */
export function LabelEditor({ node, container = false }: { node: DiagramNode; container?: boolean }) {
  const [value, setValue] = useState(node.label ?? (container ? node.id : componentInfo(node.type).name))
  const close = () => useUi.setState({ editingNode: null })
  const save = () => {
    const label = value.trim()
    if (label !== (node.label ?? '')) useEditor.getState().updateNode(node.id, { label: label || undefined })
    close()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    // Keep keys away from the canvas (Delete, arrows) while typing.
    event.stopPropagation()
    if (event.key === 'Enter') save()
    else if (event.key === 'Escape') close()
  }
  return (
    <input
      className={`label-editor nodrag nopan ${container ? 'is-container' : ''}`}
      aria-label="Título del elemento"
      value={value}
      autoFocus
      onFocus={(e) => e.target.select()}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={save}
      onDoubleClick={(e) => e.stopPropagation()}
    />
  )
}
