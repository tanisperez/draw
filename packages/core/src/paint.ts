import type { EdgeKind } from './schema.ts'

/** Colors the renderer needs. The canvas passes CSS variables; exports pass the literal theme colors. */
export interface Paint {
  bg: string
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
}

const kinds: EdgeKind[] = ['sync', 'data', 'event', 'security', 'observability', 'network', 'neutral']

/** Paint that reads the Telaio CSS variables, for the live canvas. */
export const cssPaint: Paint = {
  bg: 'var(--bg)',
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
}

/** Telaio light theme. Keep in sync with apps/web/src/styles/tokens.css. */
export const lightPaint: Paint = {
  bg: '#fcfcfd',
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
}

/** Telaio dark theme. Keep in sync with apps/web/src/styles/tokens.css. */
export const darkPaint: Paint = {
  bg: '#15161a',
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
}
