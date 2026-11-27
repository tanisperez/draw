import { Handle, Position, type NodeProps } from '@xyflow/react'
import { componentInfo } from './catalog.ts'
import type { PiantaNode } from './toFlow.ts'

/**
 * A component drawn in plain SVG, with `<text>` labels, so the same markup
 * can later be produced by the core SVG renderer.
 */
export function ComponentNode({ data, width = 192, height = 64, selected }: NodeProps<PiantaNode>) {
  const { node } = data
  const info = componentInfo(node.type)
  const label = node.label ?? info.name
  const textX = 60
  return (
    <>
      <Handle type="target" position={Position.Left} className="pianta-handle" />
      <svg className="pianta-node" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <rect className="pianta-node-card" x={0.5} y={0.5} width={width - 1} height={height - 1} rx={12} />
        <g transform={`translate(12 ${height / 2 - 18})`}>
          <rect className="pianta-node-tile" x={0.5} y={0.5} width={35} height={35} rx={9} />
          <path className="pianta-node-icon" d={info.icon} transform="translate(6 6)" />
        </g>
        <text className="pianta-node-label" x={textX} y={node.sub ? height / 2 - 3 : height / 2 + 4.5}>
          {label}
        </text>
        {node.sub && (
          <text className="pianta-node-sub" x={textX} y={height / 2 + 13}>
            {node.sub}
          </text>
        )}
        {selected && <rect className="pianta-node-selection" x={-2} y={-2} width={width + 4} height={height + 4} rx={13} />}
      </svg>
      <Handle type="source" position={Position.Right} className="pianta-handle" />
    </>
  )
}
