import { Handle, Position, type NodeProps } from '@xyflow/react'
import { componentInfo } from './catalog.ts'
import type { PiantaNode } from './toFlow.ts'

/** A container such as a namespace: dashed frame with its label in the top left corner. */
export function ContainerNode({ data, width = 480, height = 340, selected }: NodeProps<PiantaNode>) {
  const { node } = data
  const info = componentInfo(node.type)
  const label = node.label ?? node.id
  return (
    <>
      <Handle type="target" position={Position.Left} className="pianta-handle" />
      <svg
        className={selected ? 'pianta-container is-selected' : 'pianta-container'}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${info.name} ${label}`}
      >
        <rect className="pianta-container-frame" x={1} y={1} width={width - 2} height={height - 2} rx={12} />
        <g transform="translate(12 10)">
          <rect className="pianta-node-tile" x={0.5} y={0.5} width={19} height={19} rx={6} />
          <path className="pianta-node-icon" d={info.icon} transform="translate(2 2) scale(0.67)" />
        </g>
        <text className="pianta-container-label" x={39} y={24}>
          {label}
        </text>
      </svg>
      <Handle type="source" position={Position.Right} className="pianta-handle" />
    </>
  )
}
