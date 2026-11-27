import { Handle, Position, type NodeProps } from '@xyflow/react'
import { componentInfo, cssPaint, nodeMarkup } from '@pianta/core'
import type { PiantaNode } from './toFlow.ts'
import { Resizer } from './Resizer.tsx'

/**
 * A component node. Its SVG comes from the core renderer, the same markup the
 * exports and the CLI produce, painted with the theme CSS variables.
 */
export function ComponentNode({ id, data, width = 192, height = 64, selected }: NodeProps<PiantaNode>) {
  const { node } = data
  const label = node.label ?? componentInfo(node.type).name
  return (
    <>
      <Resizer id={id} visible={selected} />
      <Handle type="target" position={Position.Left} className="pianta-handle" />
      <svg className="pianta-node" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <g dangerouslySetInnerHTML={{ __html: nodeMarkup(node, cssPaint, { w: width, h: height }) }} />
      </svg>
      <Handle type="source" position={Position.Right} className="pianta-handle" />
    </>
  )
}
