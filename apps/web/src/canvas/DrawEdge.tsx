import type { CSSProperties } from 'react'
import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react'
import { GLOW_FILTER, cssPaint, dashArray, edgeGeometry, edgeGlows, edgeMarkers, edgeStroke, headMarker, trimEnds, type Side } from '@draw/core'
import type { DrawEdge as DrawEdgeType } from './toFlow.ts'
import { useCanvasPaint } from './paint.ts'

/**
 * Edge colored by its meaning (`kind`) or its tone (`color`), with its own
 * width, dash and heads, an optional animation and a label pill.
 */
export function DrawEdge(props: EdgeProps<DrawEdgeType>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data } = props
  const edge = data!.edge
  const kind = edge.kind ?? 'neutral'
  const glow = edgeGlows(edge, useCanvasPaint())
  // Same geometry as the exports, from the core renderer: the line stops where the head starts.
  const ends = trimEnds(edge, { x: sourceX, y: sourceY }, { x: targetX, y: targetY }, sourcePosition as Side, targetPosition as Side)
  const { path, label } = edgeGeometry(edge.route ?? 'orthogonal', ends.source, ends.target, sourcePosition as Side, targetPosition as Side)
  const { width, dash } = edgeStroke(edge)
  const heads = edgeMarkers(edge)
  // Marker ids are per edge, since each edge has its own size and color.
  const key = id.replace(/[^a-zA-Z0-9_-]/g, '_')
  const startId = `draw-head-${key}-start`
  const endId = `draw-head-${key}-end`
  const markers =
    (heads.start === 'none' ? '' : headMarker(startId, heads.start, edge, 'var(--edge)', cssPaint.bg, 'start')) +
    (heads.end === 'none' ? '' : headMarker(endId, heads.end, edge, 'var(--edge)', cssPaint.bg, 'end'))
  const markerStart = heads.start === 'none' ? undefined : `url(#${startId})`
  const markerEnd = heads.end === 'none' ? undefined : `url(#${endId})`
  // A tone overrides the color of the meaning, and gives the label its soft fill.
  const tone = edge.color ? cssPaint.tone[edge.color] : undefined
  const vars = (tone ? { '--edge': tone.base, '--label-fill': tone.fill, '--label-text': tone.text } : {}) as CSSProperties
  const classes = ['draw-edge', `kind-${kind}`]
  if (props.selected) classes.push('is-selected')
  const stroke: CSSProperties = { ...vars, strokeWidth: props.selected ? width + 1 : width, strokeDasharray: dashArray(dash, width) }
  return (
    <>
      <g className={`kind-${kind}`} style={vars}>
        <defs dangerouslySetInnerHTML={{ __html: markers }} />
        {glow && <path d={path} className="draw-edge-glow" style={{ strokeWidth: width + 2 }} markerStart={markerStart} markerEnd={markerEnd} />}
      </g>
      <BaseEdge path={path} className={classes.join(' ')} style={stroke} markerEnd={markerEnd} markerStart={markerStart} />
      {edge.anim && edge.anim !== 'none' && <path d={path} className={`draw-edge-anim kind-${kind} anim-${edge.anim}`} style={vars} />}
      {edge.label && (
        <EdgeLabelRenderer>
          <div
            className={`draw-edge-label kind-${kind}${glow ? ' is-glowing' : ''}${data!.dimmed ? ' is-dimmed' : ''}`}
            style={{ ...vars, transform: `translate(-50%, -50%) translate(${label.x}px, ${label.y}px)` }}
          >
            {edge.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

/** Shared definitions for the edges: the glow filter. */
export function EdgeMarkers() {
  return (
    <svg className="draw-markers" aria-hidden="true">
      <defs dangerouslySetInnerHTML={{ __html: GLOW_FILTER }} />
    </svg>
  )
}
