import { Handle, Position, type NodeProps } from '@xyflow/react'
import { componentInfo, containerMarkup, cssPaint } from '@draw/core'
import { useEditor } from '../store.ts'
import { Icon } from '../components/Icon.tsx'
import { icons } from '../components/icons.ts'
import type { DrawNode } from './toFlow.ts'
import { Resizer } from './Resizer.tsx'
import { CommentBadge } from './CommentBadge.tsx'
import { LabelEditor } from './LabelEditor.tsx'
import { useUi } from '../ui.ts'

/** A container such as a namespace, drawn by the core renderer. Collapsed, it shows a summary card. */
export function ContainerNode({ id, data, width = 480, height = 340, selected }: NodeProps<DrawNode>) {
  const editing = useUi((s) => s.editingNode === id)
  const { node, summary } = data
  const label = node.label ?? node.id
  const collapsed = node.collapsed === true
  return (
    <>
      <Resizer id={id} visible={selected && !collapsed} minWidth={160} minHeight={80} />
      <Handle type="target" position={Position.Left} className="draw-handle" />
      <svg
        className={collapsed ? 'draw-node' : 'draw-container'}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${componentInfo(node.type).name} ${label}`}
      >
        <g dangerouslySetInnerHTML={{ __html: containerMarkup(node, cssPaint, { w: width, h: height }, summary) }} />
        {selected && !collapsed && <rect className="draw-container-selection" x={1} y={1} width={width - 2} height={height - 2} rx={12} />}
      </svg>
      <button
        type="button"
        className={`container-toggle nodrag ${collapsed ? 'is-collapsed' : ''}`}
        aria-label={collapsed ? `Desplegar ${label}` : `Plegar ${label}`}
        title={collapsed ? 'Desplegar' : 'Plegar'}
        onClick={(event) => {
          event.stopPropagation()
          useEditor.getState().updateNode(id, { collapsed: collapsed ? undefined : true })
        }}
      >
        <Icon d={icons.chevronDown} size={14} />
      </button>
      {editing && <LabelEditor node={node} container />}
      <CommentBadge id={id} />
      <Handle type="source" position={Position.Right} className="draw-handle" />
    </>
  )
}
