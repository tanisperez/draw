import { createStore, get, set } from 'idb-keyval'

/**
 * Local version history: the last 30 autosaves, as in the "Archivo,
 * exportación y versiones" board. Saves closer than a few minutes merge into
 * one version, so the list shows real steps rather than every keystroke.
 */
export interface Version {
  at: number
  title: string
  source: string
}

const db = createStore('draw-history', 'versions')
/** History kept before the rename to Draw. */
const legacyDb = createStore('pianta-history', 'versions')
const KEY = 'versions'
const LIMIT = 30
const MERGE_MS = 3 * 60 * 1000

export async function listVersions(): Promise<Version[]> {
  return (await get<Version[]>(KEY, db)) ?? (await get<Version[]>(KEY, legacyDb)) ?? []
}

/** Records the current source. `milestone` starts a new version even within the merge window. */
export async function recordVersion(source: string, title: string, milestone = false): Promise<void> {
  const versions = await listVersions()
  const last = versions.at(-1)
  if (last?.source === source) return
  const now = Date.now()
  const merge = !milestone && last !== undefined && last.title === title && now - last.at < MERGE_MS
  const next = merge ? [...versions.slice(0, -1), { at: now, title, source }] : [...versions, { at: now, title, source }]
  await set(KEY, next.slice(-LIMIT), db)
}
