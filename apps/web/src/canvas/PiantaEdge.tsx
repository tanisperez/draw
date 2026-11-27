import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react'
import { MARKER_ENDS, cssPaint, edgeGeometry, edgeMarkers, markerMarkup, type EdgeKind } from '@pianta/core'
import type { PiantaEdge as PiantaEdgeType } from './toFlow.ts'

/** Edge colored by its meaning (`kind`), with an optional reverse arrow and animation. */
export function PiantaEdge(props: EdgeProps<PiantaEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, data } = props
  const edge = data!.edge
  const kind = edge.kind ?? 'neutral'
  // Same geometry as the exports, from the core renderer.
  const { path, label } = edgeGeometry(edge.route ?? 'orthogonal', { x: sourceX, y: sourceY }, { x: targetX, y: targetY })
  const [labelX, labelY] = [label.x, label.y]

  const heads = edgeMarkers(edge)
  const classes = ['pianta-edge', `kind-${kind}`, `style-${edge.style ?? 'solid'}`]
  if (props.selected) classes.push('is-selected')
  return (
    <>
      <BaseEdge
        path={path}
        className={classes.join(' ')}
        markerEnd={heads.end === 'none' ? undefined : `url(#pianta-${heads.end}-${kind})`}
        markerStart={heads.start === 'none' ? undefined : `url(#pianta-${heads.start}-${kind})`}
      />
      {edge.anim && edge.anim !== 'none' && <path d={path} className={`pianta-edge-anim kind-${kind} anim-${edge.anim}`} />}
      {edge.label && (
        <EdgeLabelRenderer>
          <div className={`pianta-edge-label kind-${kind}`} style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}>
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
    <svg className="pianta-markers" aria-hidden="true">
      <defs dangerouslySetInnerHTML={{ __html: markers }} />
    </svg>
  )
}
