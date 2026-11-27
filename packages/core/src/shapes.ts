import type { ShapeId } from './catalog.ts'

/** Colors used to draw an outline. */
export interface ShapeColors {
  fill: string
  stroke: string
  /** Secondary fill (cylinder tops, title bars), the category tile color. */
  tint: string
  /** Strong color for small marks, the category stroke color. */
  mark: string
}

/** Space inside the outline that the icon and the text may use. */
export interface Inset {
  left: number
  right: number
  top: number
  bottom: number
}

export interface Outline {
  markup: string
  inset: Inset
}

const n = (value: number) => Number(value.toFixed(2)).toString()
const SW = 'stroke-width="1.25" stroke-linejoin="round"'

const inset = (left: number, right = 12, top = 0, bottom = 0): Inset => ({ left, right, top, bottom })

/**
 * Outline of a node of size `w` x `h`. The paths follow the design boards,
 * scaled to the node size, with the stroke drawn inside the box.
 */
export function outline(shape: ShapeId, w: number, h: number, c: ShapeColors): Outline {
  const filled = `fill="${c.fill}" stroke="${c.stroke}" ${SW}`
  switch (shape) {
    case 'hexagon':
      return { markup: `<path d="M18 0.6 H${n(w - 18)} L${n(w - 0.6)} ${n(h / 2)} L${n(w - 18)} ${n(h - 0.6)} H18 L0.6 ${n(h / 2)} Z" ${filled}/>`, inset: inset(18, 18) }
    case 'portal':
      return {
        markup:
          `<path d="M14 0.6 H${n(w - 14)} L${n(w - 0.6)} 14 V${n(h - 14)} L${n(w - 14)} ${n(h - 0.6)} H14 L0.6 ${n(h - 14)} V14 Z" ${filled}/>` +
          `<path d="M18 5 H${n(w - 18)} M18 ${n(h - 5)} H${n(w - 18)}" fill="none" stroke="${c.stroke}" ${SW}/>`,
        inset: inset(20, 16),
      }
    case 'wedge':
      return { markup: `<path d="M0.6 12 L${n(w - 0.6)} 0.6 V${n(h - 0.6)} L0.6 ${n(h - 12)} Z" ${filled}/>`, inset: inset(16) }
    case 'ellipse':
      return { markup: `<ellipse cx="${n(w / 2)}" cy="${n(h / 2)}" rx="${n(w / 2 - 0.6)}" ry="${n(h / 2 - 0.6)}" ${filled}/>`, inset: inset(26, 26) }
    case 'parallelogram':
      return { markup: `<path d="M16 0.6 H${n(w - 0.6)} L${n(w - 16)} ${n(h - 0.6)} H0.6 Z" ${filled}/>`, inset: inset(22, 22) }
    case 'cloud': {
      // Union of circles: stroked pass underneath, filled pass on top, as in the design.
      const sx = w / 216
      const sy = h / 84
      const parts = [
        [40, 56, 22],
        [84, 38, 26],
        [136, 34, 30],
        [178, 54, 24],
      ]
      // The filled base starts higher than the stroked one so it hides the stroke between the lobes.
      const blobs = (attrs: string, top: number) =>
        parts.map(([x, y, r]) => `<ellipse cx="${n(x * sx)}" cy="${n(y * sy)}" rx="${n(r * sx)}" ry="${n(r * sy)}" ${attrs}/>`).join('') +
        `<rect x="${n(40 * sx)}" y="${n(top * sy)}" width="${n(138 * sx)}" height="${n((78 - top) * sy)}" ${attrs}/>`
      return { markup: blobs(`fill="${c.stroke}" stroke="${c.stroke}" stroke-width="2.5"`, 56) + blobs(`fill="${c.fill}"`, 40), inset: inset(34, 20, 26, 4) }
    }
    case 'bucket':
      return {
        markup:
          `<path d="M0.6 9 A${n(w / 2 - 0.6)} 9 0 0 1 ${n(w - 0.6)} 9 L${n(w - 14)} ${n(h - 9)} A${n(w / 2 - 14)} 9 0 0 1 14 ${n(h - 9)} Z" ${filled}/>` +
          `<ellipse cx="${n(w / 2)}" cy="9" rx="${n(w / 2 - 0.6)}" ry="8.4" fill="${c.tint}" stroke="${c.stroke}" ${SW}/>`,
        inset: inset(22, 22, 16, 6),
      }
    case 'window':
      return {
        markup:
          `<rect x="0.6" y="0.6" width="${n(w - 1.2)}" height="${n(h - 1.2)}" rx="10" ${filled}/>` +
          `<path d="M0.6 14 V10.6 A10 10 0 0 1 10.6 0.6 H${n(w - 10.6)} A10 10 0 0 1 ${n(w - 0.6)} 10.6 V14 Z" fill="${c.tint}"/>` +
          `<path d="M0.6 14 H${n(w - 0.6)}" fill="none" stroke="${c.stroke}" ${SW}/>` +
          [12, 20, 28].map((x) => `<circle cx="${x}" cy="7.3" r="2.1" fill="${c.stroke}"/>`).join(''),
        inset: inset(12, 12, 14),
      }
    case 'pill':
      return { markup: `<rect x="0.6" y="0.6" width="${n(w - 1.2)}" height="${n(h - 1.2)}" rx="${n(h / 2 - 0.6)}" ${filled}/>`, inset: inset(20, 20) }
    case 'cylinder':
      return {
        markup:
          `<path d="M0.6 11 A${n(w / 2 - 0.6)} 11 0 0 1 ${n(w - 0.6)} 11 V${n(h - 11)} A${n(w / 2 - 0.6)} 11 0 0 1 0.6 ${n(h - 11)} Z" ${filled}/>` +
          `<ellipse cx="${n(w / 2)}" cy="11" rx="${n(w / 2 - 0.6)}" ry="10.4" fill="${c.tint}" stroke="${c.stroke}" ${SW}/>`,
        inset: inset(14, 14, 22, 8),
      }
    case 'queue':
      return {
        markup:
          `<rect x="0.6" y="0.6" width="${n(w - 1.2)}" height="${n(h - 1.2)}" rx="${n(h / 2 - 0.6)}" ${filled}/>` +
          [0.15, 0.32, 0.5]
            .map((o, i) => `<rect x="${n(w - 82 + i * 22)}" y="${n(h / 2 - 13)}" width="14" height="26" rx="4" fill="${c.mark}" fill-opacity="${o}" stroke="${c.stroke}" ${SW}/>`)
            .join(''),
        inset: inset(20, 90),
      }
    case 'topic':
      return {
        markup:
          `<path d="M26 0.6 H${n(w - 8)} Q${n(w - 0.6)} 0.6 ${n(w - 0.6)} 8 V${n(h - 8)} Q${n(w - 0.6)} ${n(h - 0.6)} ${n(w - 8)} ${n(h - 0.6)} H26 L0.6 ${n(h / 2)} Z" ${filled}/>` +
          `<circle cx="15" cy="${n(h / 2)}" r="4" fill="${c.fill}" stroke="${c.stroke}" ${SW}/>`,
        inset: inset(28),
      }
    case 'box':
    default:
      return { markup: `<rect x="0.6" y="0.6" width="${n(w - 1.2)}" height="${n(h - 1.2)}" rx="12" ${filled}/>`, inset: inset(12) }
  }
}
