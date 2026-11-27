import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react'
import { edgeGeometry } from '@pianta/core'
import type { PiantaEdge as PiantaEdgeType } from './toFlow.ts'

/** Edge colored by its meaning (`kind`), with an optional reverse arrow and animation. */
export function PiantaEdge(props: EdgeProps<PiantaEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, data } = props
  const edge = data!.edge
  const kind = edge.kind ?? 'neutral'
  // Same geometry as the exports, from the core renderer.
  const { path, label } = edgeGeometry(edge.route ?? 'orthogonal', { x: sourceX, y: sourceY }, { x: targetX, y: targetY })
  const [labelX, labelY] = [label.x, label.y]

  const classes = ['pianta-edge', `kind-${kind}`, `style-${edge.style ?? 'solid'}`]
  if (props.selected) classes.push('is-selected')
  return (
    <>
      <BaseEdge
        path={path}
        className={classes.join(' ')}
        markerEnd={`url(#pianta-arrow-${kind})`}
        markerStart={edge.both ? `url(#pianta-arrow-${kind})` : undefined}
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

const kinds = ['sync', 'data', 'event', 'security', 'observability', 'network', 'neutral'] as const

/** Arrowhead markers, one per meaning, so their fill follows the theme variables. */
export function EdgeMarkers() {
  return (
    <svg className="pianta-markers" aria-hidden="true">
      <defs>
        {kinds.map((kind) => (
          <marker
            key={kind}
            id={`pianta-arrow-${kind}`}
            viewBox="0 0 10 10"
            refX={8}
            refY={5}
            markerWidth={10}
            markerHeight={10}
            markerUnits="userSpaceOnUse"
            orient="auto-start-reverse"
          >
            <path d="M1 1 L9 5 L1 9 Z" style={{ fill: `var(--edge-${kind})` }} />
          </marker>
        ))}
      </defs>
    </svg>
  )
}
