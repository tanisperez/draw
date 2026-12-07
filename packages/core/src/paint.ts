import { CATEGORIES, type CategoryId } from './catalog.ts'
import type { EdgeKind, Tone } from './schema.ts'

/** Colors of a component category: icon strokes, the icon tile and the node border. */
export interface CategoryPaint {
  stroke: string
  tile: string
  border: string
}

/** Colors of a scheme tone: the solid tab, its text, the soft fill, the border and the title text. */
export interface TonePaint {
  base: string
  onBase: string
  fill: string
  border: string
  text: string
}

export const TONES: { id: Tone; label: string }[] = [
  { id: 'gray', label: 'Gris' },
  { id: 'indigo', label: 'Índigo' },
  { id: 'green', label: 'Verde' },
  { id: 'amber', label: 'Ámbar' },
  { id: 'red', label: 'Rojo' },
  { id: 'teal', label: 'Turquesa' },
  { id: 'blue', label: 'Azul' },
  { id: 'purple', label: 'Morado' },
]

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
  tone: Record<Tone, TonePaint>
  /** Draw a soft halo around shapes and edges (the Neón theme). */
  glow?: boolean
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

/** Light tones, the soft fills of the "Formas básicas" board. */
const LIGHT_TONES: Record<Tone, TonePaint> = {
  gray: { base: '#5c606e', onBase: '#ffffff', fill: '#eceef2', border: '#cdd0d8', text: '#1b1c22' },
  indigo: { base: '#4f57d8', onBase: '#ffffff', fill: '#e8e9fd', border: '#a7abec', text: '#2f36a8' },
  green: { base: '#1d8657', onBase: '#ffffff', fill: '#e2f4ea', border: '#8ec2ab', text: '#155f3e' },
  amber: { base: '#9a6500', onBase: '#ffffff', fill: '#fbf0d9', border: '#e6cf9a', text: '#5c4400' },
  red: { base: '#cf3535', onBase: '#ffffff', fill: '#fde7e7', border: '#efb3b3', text: '#8f1f1f' },
  teal: { base: '#0f7a86', onBase: '#ffffff', fill: '#dff2f4', border: '#93c9cf', text: '#0b5a63' },
  blue: { base: '#1c6fb0', onBase: '#ffffff', fill: '#e1eefa', border: '#8eb7d8', text: '#134f80' },
  purple: { base: '#7b3fbf', onBase: '#ffffff', fill: '#f1e8fb', border: '#bd9fdf', text: '#5b2d8f' },
}

const tones = (bases: Record<Tone, string>, make: (base: string) => TonePaint) =>
  Object.fromEntries(Object.entries(bases).map(([id, base]) => [id, make(base)])) as Record<Tone, TonePaint>

/** Dark tones: the Telaio dark hues, with fills and borders mixed from the dark surfaces. */
const DARK_TONES = tones(
  { gray: '#a0a3ae', indigo: '#8d93f2', green: '#4fc88f', amber: '#e8b75a', red: '#f27171', teal: '#4fc3cf', blue: '#62b3f0', purple: '#b48ae8' },
  (base) => ({ base, onBase: '#15161a', fill: mix('#15161a', base, 0.14), border: mix('#23252c', base, 0.5), text: mix(base, '#ffffff', 0.4) }),
)

/** Neón tones: the same hues raised in lightness for a near black ground. */
const NEON_TONES = tones(
  { gray: '#b4b8c3', indigo: '#8f95ff', green: '#7ee2a8', amber: '#f5c46b', red: '#ff8a8a', teal: '#6fd9e3', blue: '#7cc4ff', purple: '#c39bff' },
  (base) => ({ base, onBase: '#11121a', fill: mix('#11121a', base, 0.1), border: base, text: mix(base, '#ffffff', 0.45) }),
)

const uniformTones = (paint: TonePaint) => Object.fromEntries(TONES.map((t) => [t.id, paint])) as Record<Tone, TonePaint>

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
  tone: Object.fromEntries(
    TONES.map(({ id }) => [
      id,
      { base: `var(--tone-${id})`, onBase: `var(--tone-${id}-on)`, fill: `var(--tone-${id}-fill)`, border: `var(--tone-${id}-border)`, text: `var(--tone-${id}-text)` },
    ]),
  ) as Record<Tone, TonePaint>,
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
  tone: LIGHT_TONES,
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
  tone: DARK_TONES,
}

function toneVars(tone: Record<Tone, TonePaint>): string {
  return TONES.map(({ id }) => {
    const t = tone[id]
    return `--tone-${id}:${t.base};--tone-${id}-on:${t.onBase};--tone-${id}-fill:${t.fill};--tone-${id}-border:${t.border};--tone-${id}-text:${t.text};`
  }).join('')
}

/** CSS custom properties for the category colors, for light and dark, so the canvas can use `cssPaint`. */
export function categoryCss(): string {
  const vars = (make: (base: string) => CategoryPaint) =>
    CATEGORIES.map((c) => {
      const p = make(c.color)
      return `--cat-${c.id}:${p.stroke};--cat-${c.id}-tile:${p.tile};--cat-${c.id}-border:${p.border};`
    }).join('') + toneVars(make === lightCategory ? LIGHT_TONES : DARK_TONES)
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
  tone: uniformTones({ base: '#ffffff', onBase: '#16406f', fill: '#1b4a7e', border: '#9dbbe2', text: '#ffffff' }),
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
  tone: uniformTones({ base: '#000000', onBase: '#ffffff', fill: '#ffffff', border: '#5c5c5c', text: '#000000' }),
}

/** Neon category colors: the base raised towards white, on a faint tinted tile. */
function neonCategory(base: string): CategoryPaint {
  const stroke = mix(base, '#ffffff', 0.45)
  return { stroke, tile: mix('#11121a', stroke, 0.14), border: stroke }
}

/** "Neón": a near black ground with bright hues that glow. */
export const neonPaint: Paint = {
  bg: '#11121a',
  surface: '#171826',
  raised: '#1a1b2a',
  border: '#2a2c40',
  borderStrong: '#3a3d58',
  borderHover: '#4b4f70',
  fg: '#e6e8f5',
  fgMuted: '#a3a8c3',
  fgSubtle: '#7a7f9e',
  accent: '#8f95ff',
  accentSubtle: '#232648',
  gridDot: '#23253a',
  edge: { sync: '#8f95ff', data: '#7ee2a8', event: '#f5c46b', security: '#ff8a8a', observability: '#6fd9e3', network: '#7cc4ff', neutral: '#b4b8c3' },
  category: categories(neonCategory),
  tone: NEON_TONES,
  glow: true,
}

export const THEMES = {
  light: { label: 'Claro', paint: lightPaint },
  dark: { label: 'Oscuro', paint: darkPaint },
  blueprint: { label: 'Plano', paint: blueprintPaint },
  print: { label: 'Impresión', paint: printPaint },
  neon: { label: 'Neón', paint: neonPaint },
} as const
export type ThemeId = keyof typeof THEMES

/** Interface colors for a canvas drawn in another theme, so its toolbar and labels stay readable. */
const SCOPE_UI: Record<ThemeId, { scheme: 'light' | 'dark'; overlay: string; hover: string; accentText: string; accentFg: string }> = {
  light: { scheme: 'light', overlay: '#ffffff', hover: '#1b1c2213', accentText: '#3f47c4', accentFg: '#ffffff' },
  dark: { scheme: 'dark', overlay: '#262830', hover: '#ffffff0d', accentText: '#a3a9ff', accentFg: '#ffffff' },
  blueprint: { scheme: 'dark', overlay: '#1b4a7e', hover: '#ffffff14', accentText: '#ffffff', accentFg: '#16406f' },
  print: { scheme: 'light', overlay: '#ffffff', hover: '#00000012', accentText: '#000000', accentFg: '#ffffff' },
  neon: { scheme: 'dark', overlay: '#1d1e2e', hover: '#ffffff0f', accentText: '#b3b7ff', accentFg: '#11121a' },
}

/**
 * CSS that redraws the canvas in a diagram's own theme: every variable the
 * renderer reads, scoped to `[data-diagram-theme]` on the canvas host.
 */
export function diagramThemeCss(): string {
  return (Object.keys(THEMES) as ThemeId[])
    .map((id) => {
      const p = THEMES[id].paint
      const ui = SCOPE_UI[id]
      const vars =
        `color-scheme:${ui.scheme};--bg:${p.bg};--surface:${p.surface};--raised:${p.raised};--overlay:${ui.overlay};--border:${p.border};` +
        `--border-strong:${p.borderStrong};--border-hover:${p.borderHover};--fg:${p.fg};--fg-muted:${p.fgMuted};--fg-subtle:${p.fgSubtle};` +
        `--accent:${p.accent};--accent-subtle:${p.accentSubtle};--accent-text:${ui.accentText};--accent-fg:${ui.accentFg};--hover:${ui.hover};--grid-dot:${p.gridDot};` +
        kinds.map((k) => `--edge-${k}:${p.edge[k]};`).join('') +
        CATEGORIES.map((c) => {
          const cat = p.category[c.id]
          return `--cat-${c.id}:${cat.stroke};--cat-${c.id}-tile:${cat.tile};--cat-${c.id}-border:${cat.border};`
        }).join('') +
        toneVars(p.tone)
      return `[data-diagram-theme='${id}']{${vars}}`
    })
    .join('')
}

/** SVG filter behind the glow of the Neón theme. Shapes and edges reference it as `url(#draw-glow)`. */
export const GLOW_FILTER =
  '<filter id="draw-glow" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="5"/></filter>'
