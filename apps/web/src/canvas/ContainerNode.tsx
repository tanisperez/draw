import { Handle, Position, type NodeProps } from '@xyflow/react'
import { componentInfo, containerMarkup, cssPaint } from '@pianta/core'
import type { PiantaNode } from './toFlow.ts'

/** A container such as a namespace, drawn by the core renderer. */
export function ContainerNode({ data, width = 480, height = 340, selected }: NodeProps<PiantaNode>) {
  const { node } = data
  const label = node.label ?? node.id
  return (
    <>
      <Handle type="target" position={Position.Left} className="pianta-handle" />
      <svg className="pianta-container" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${componentInfo(node.type).name} ${label}`}>
        <g dangerouslySetInnerHTML={{ __html: containerMarkup(node, cssPaint, { w: width, h: height }) }} />
        {selected && <rect className="pianta-container-selection" x={1} y={1} width={width - 2} height={height - 2} rx={12} />}
      </svg>
      <Handle type="source" position={Position.Right} className="pianta-handle" />
    </>
  )
}
