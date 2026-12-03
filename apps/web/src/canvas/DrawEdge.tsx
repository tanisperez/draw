import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react'
import { MARKER_ENDS, cssPaint, edgeGeometry, edgeMarkers, markerMarkup, type EdgeKind, type Side } from '@draw/core'
import type { DrawEdge as DrawEdgeType } from './toFlow.ts'

/** Edge colored by its meaning (`kind`), with an optional reverse arrow and animation. */
export function DrawEdge(props: EdgeProps<DrawEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data } = props
  const edge = data!.edge
  const kind = edge.kind ?? 'neutral'
  // Same geometry as the exports, from the core renderer.
  const { path, label } = edgeGeometry(edge.route ?? 'orthogonal', { x: sourceX, y: sourceY }, { x: targetX, y: targetY }, sourcePosition as Side, targetPosition as Side)
  const [labelX, labelY] = [label.x, label.y]

  const heads = edgeMarkers(edge)
  const classes = ['draw-edge', `kind-${kind}`, `style-${edge.style ?? 'solid'}`]
  if (props.selected) classes.push('is-selected')
  return (
    <>
      <BaseEdge
        path={path}
        className={classes.join(' ')}
        markerEnd={heads.end === 'none' ? undefined : `url(#draw-${heads.end}-${kind})`}
        markerStart={heads.start === 'none' ? undefined : `url(#draw-${heads.start}-${kind})`}
      />
      {edge.anim && edge.anim !== 'none' && <path d={path} className={`draw-edge-anim kind-${kind} anim-${edge.anim}`} />}
      {edge.label && (
        <EdgeLabelRenderer>
          <div className={`draw-edge-label kind-${kind}${data!.dimmed ? ' is-dimmed' : ''}`} style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}>
            {edge.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

const kinds: EdgeKind[] = ['sync', 'data', 'event', 'security', 'observability', 'network', 'neutral']
const markers = kinds.flatMap((kind) => MARKER_ENDS.map((shape) => markerMarkup(shape, kind, cssPaint.edge[kind]))).join('')

/** Arrowhead markers for every shape and meaning, painted with the theme variables. */
export function EdgeMarkers() {
  return (
    <svg className="draw-markers" aria-hidden="true">
      <defs dangerouslySetInnerHTML={{ __html: markers }} />
    </svg>
  )
}
