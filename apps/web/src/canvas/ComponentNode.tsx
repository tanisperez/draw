import { Handle, Position, type NodeProps } from '@xyflow/react'
import { componentInfo, cssPaint, nodeMarkup } from '@draw/core'
import type { DrawNode } from './toFlow.ts'
import { Resizer } from './Resizer.tsx'
import { CommentBadge } from './CommentBadge.tsx'

/**
 * A component node. Its SVG comes from the core renderer, the same markup the
 * exports and the CLI produce, painted with the theme CSS variables.
 */
export function ComponentNode({ id, data, width = 192, height = 64, selected }: NodeProps<DrawNode>) {
  const { node } = data
  const label = node.label ?? componentInfo(node.type).name
  return (
    <>
      <Resizer id={id} visible={selected} />
      <Handle type="target" position={Position.Left} className="draw-handle" />
      <svg className="draw-node" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <g dangerouslySetInnerHTML={{ __html: nodeMarkup(node, cssPaint, { w: width, h: height }) }} />
      </svg>
      <CommentBadge id={id} />
      <Handle type="source" position={Position.Right} className="draw-handle" />
    </>
  )
}
