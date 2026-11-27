import { CATEGORIES, type CategoryId } from './catalog.ts'
import type { EdgeKind } from './schema.ts'

/** Colors of a component category: icon strokes, the icon tile and the node border. */
export interface CategoryPaint {
  stroke: string
  tile: string
  border: string
}

/** Colors the renderer needs. The canvas passes CSS variables; exports pass the literal theme colors. */
export interface Paint {
  bg: string
  surface: string
  raised: string
  border: string
  borderStrong: string
  borderHover: string
  fg: string
  fgMuted: string
  fgSubtle: string
  accent: string
  accentSubtle: string
  gridDot: string
  edge: Record<EdgeKind, string>
  category: Record<CategoryId, CategoryPaint>
}

function hex(color: string): [number, number, number] {
  const v = parseInt(color.slice(1), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

/** Mixes `a` towards `b` by `t` (0..1), as in the design's derived colors. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hex(a)
  const [br, bg, bb] = hex(b)
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0')
  return `#${c(ar, br)}${c(ag, bg)}${c(ab, bb)}`
}

/** Light colors of a category: the design's tiles and borders are white mixed with the base color. */
export function lightCategory(base: string): CategoryPaint {
  return { stroke: base, tile: mix('#ffffff', base, 0.13), border: mix('#ffffff', base, 0.5) }
}

/** Dark colors of a category: a lighter stroke, and tile and border mixed from the dark surfaces. */
export function darkCategory(base: string): CategoryPaint {
  const stroke = mix(base, '#ffffff', 0.35)
  return { stroke, tile: mix('#15161a', stroke, 0.13), border: mix('#23252c', stroke, 0.45) }
}

const categories = (make: (base: string) => CategoryPaint) =>
  Object.fromEntries(CATEGORIES.map((c) => [c.id, make(c.color)])) as Record<CategoryId, CategoryPaint>

const kinds: EdgeKind[] = ['sync', 'data', 'event', 'security', 'observability', 'network', 'neutral']

/** Paint that reads the Telaio CSS variables, for the live canvas. */
export const cssPaint: Paint = {
  bg: 'var(--bg)',
  surface: 'var(--surface)',
  raised: 'var(--raised)',
  border: 'var(--border)',
  borderStrong: 'var(--border-strong)',
  borderHover: 'var(--border-hover)',
  fg: 'var(--fg)',
  fgMuted: 'var(--fg-muted)',
  fgSubtle: 'var(--fg-subtle)',
  accent: 'var(--accent)',
  accentSubtle: 'var(--accent-subtle)',
  gridDot: 'var(--grid-dot)',
  edge: Object.fromEntries(kinds.map((k) => [k, `var(--edge-${k})`])) as Record<EdgeKind, string>,
  category: Object.fromEntries(
    CATEGORIES.map((c) => [c.id, { stroke: `var(--cat-${c.id})`, tile: `var(--cat-${c.id}-tile)`, border: `var(--cat-${c.id}-border)` }]),
  ) as Record<CategoryId, CategoryPaint>,
}

/** Telaio light theme. Keep in sync with apps/web/src/styles/tokens.css. */
export const lightPaint: Paint = {
  bg: '#fcfcfd',
  surface: '#f4f5f7',
  raised: '#ffffff',
  border: '#e3e5ea',
  borderStrong: '#cdd0d8',
  borderHover: '#b4b8c3',
  fg: '#1b1c22',
  fgMuted: '#5c606e',
  fgSubtle: '#8b8e9a',
  accent: '#4f57d8',
  accentSubtle: '#e8e9fd',
  gridDot: '#d9dbe1',
  edge: { sync: '#4f57d8', data: '#1d8657', event: '#9a6500', security: '#cf3535', observability: '#0f7a86', network: '#1c6fb0', neutral: '#5c606e' },
  category: categories(lightCategory),
}

/** Telaio dark theme. Keep in sync with apps/web/src/styles/tokens.css. */
export const darkPaint: Paint = {
  bg: '#15161a',
  surface: '#1b1c21',
  raised: '#23252c',
  border: '#2c2e36',
  borderStrong: '#3b3e48',
  borderHover: '#4a4d57',
  fg: '#e9eaee',
  fgMuted: '#a0a3ae',
  fgSubtle: '#6f7280',
  accent: '#5b63e6',
  accentSubtle: '#272b4d',
  gridDot: '#2a2c34',
  edge: { sync: '#7a80eb', data: '#4fc88f', event: '#e8b75a', security: '#f27171', observability: '#4fc3cf', network: '#62b3f0', neutral: '#a0a3ae' },
  category: categories(darkCategory),
}

/** CSS custom properties for the category colors, for light and dark, so the canvas can use `cssPaint`. */
export function categoryCss(): string {
  const vars = (make: (base: string) => CategoryPaint) =>
    CATEGORIES.map((c) => {
      const p = make(c.color)
      return `--cat-${c.id}:${p.stroke};--cat-${c.id}-tile:${p.tile};--cat-${c.id}-border:${p.border};`
    }).join('')
  // Same selectors as the theme tokens: system dark unless light is forced, or dark forced.
  return (
    `:root{${vars(lightCategory)}}` +
    `@media (prefers-color-scheme: dark){:root:not([data-theme='light']){${vars(darkCategory)}}}` +
    `:root[data-theme='dark']{${vars(darkCategory)}}`
  )
}

const uniformCategories = (paint: CategoryPaint) =>
  Object.fromEntries(CATEGORIES.map((c) => [c.id, paint])) as Record<CategoryId, CategoryPaint>

/** "Plano": a blueprint look for technical documents, white lines on deep blue. */
export const blueprintPaint: Paint = {
  bg: '#16406f',
  surface: '#1b4a7e',
  raised: '#1a4678',
  border: '#5f8cc4',
  borderStrong: '#9dbbe2',
  borderHover: '#9dbbe2',
  fg: '#ffffff',
  fgMuted: '#cfe0f5',
  fgSubtle: '#9dbbe2',
  accent: '#ffffff',
  accentSubtle: '#24568f',
  gridDot: '#24568f',
  edge: { sync: '#ffffff', data: '#b9f0d1', event: '#ffe19c', security: '#ffc0c0', observability: '#b3edf1', network: '#cfe5ff', neutral: '#d6e2f0' },
  category: uniformCategories({ stroke: '#ffffff', tile: '#24568f', border: '#9dbbe2' }),
}

/** "Impresión": black and white, no color, for paper. Meanings stay apart by stroke style only. */
export const printPaint: Paint = {
  bg: '#ffffff',
  surface: '#f2f2f2',
  raised: '#ffffff',
  border: '#c4c4c4',
  borderStrong: '#8a8a8a',
  borderHover: '#8a8a8a',
  fg: '#000000',
  fgMuted: '#3d3d3d',
  fgSubtle: '#6b6b6b',
  accent: '#000000',
  accentSubtle: '#eeeeee',
  gridDot: '#dddddd',
  edge: { sync: '#000000', data: '#000000', event: '#000000', security: '#000000', observability: '#000000', network: '#000000', neutral: '#5c5c5c' },
  category: uniformCategories({ stroke: '#000000', tile: '#efefef', border: '#5c5c5c' }),
}

export const THEMES = {
  light: { label: 'Claro', paint: lightPaint },
  dark: { label: 'Oscuro', paint: darkPaint },
  blueprint: { label: 'Plano', paint: blueprintPaint },
  print: { label: 'Impresión', paint: printPaint },
} as const
export type ThemeId = keyof typeof THEMES
