import { Handle, Position, type NodeProps } from '@xyflow/react'
import { componentInfo, cssPaint, nodeMarkup } from '@pianta/core'
import type { PiantaNode } from './toFlow.ts'

/**
 * A component node. Its SVG comes from the core renderer, the same markup the
 * exports and the CLI produce, painted with the theme CSS variables.
 */
export function ComponentNode({ data, width = 192, height = 64, selected }: NodeProps<PiantaNode>) {
  const { node } = data
  const label = node.label ?? componentInfo(node.type).name
  return (
    <>
      <Handle type="target" position={Position.Left} className="pianta-handle" />
      <svg className="pianta-node" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <g dangerouslySetInnerHTML={{ __html: nodeMarkup(node, cssPaint, { w: width, h: height }) }} />
        {selected && <rect className="pianta-node-selection" x={-2} y={-2} width={width + 4} height={height + 4} rx={13} />}
      </svg>
      <Handle type="source" position={Position.Right} className="pianta-handle" />
    </>
  )
}
