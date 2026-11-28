import { createStore, get, set } from 'idb-keyval'

/**
 * Local index of recent diagrams for the home screen, from the "Google Drive"
 * board. It is read first, so recents show at once and offline; Drive's own
 * list is merged in afterwards. Each entry keeps the last known source, which
 * the home screen renders as a thumbnail with the current theme.
 */
export interface Recent {
  /** `drive:<file id>` or `file:<file name>`. */
  key: string
  kind: 'drive' | 'file'
  name: string
  title: string
  source: string
  /** Last time the diagram was opened or saved here, in ms. */
  at: number
  pinned: boolean
  driveId?: string
  /** Handle of the file on disk, when the browser supports the File System Access API. */
  fileHandle?: FileSystemFileHandle | null
}

export type RecentInput = Omit<Recent, 'key' | 'at' | 'pinned'>

const db = createStore('draw-recents', 'recents')
const KEY = 'recents'
/** Unpinned entries kept; pinned ones are never dropped. */
export const LIMIT = 30

export const recentKey = (entry: Pick<Recent, 'kind' | 'driveId' | 'name'>) =>
  entry.kind === 'drive' ? `drive:${entry.driveId}` : `file:${entry.name}`

/** Puts an entry first, keeping its pin, and drops the oldest unpinned entries over the limit. */
export function upsertRecent(list: Recent[], input: RecentInput, now: number): Recent[] {
  const key = recentKey(input)
  const previous = list.find((r) => r.key === key)
  const entry: Recent = { ...previous, ...input, key, at: now, pinned: previous?.pinned ?? false }
  const rest = list.filter((r) => r.key !== key)
  let unpinned = 1
  return [entry, ...rest].filter((r) => r === entry || r.pinned || unpinned++ < LIMIT)
}

/** Most recent first. */
export function sortRecents(list: Recent[]): Recent[] {
  return [...list].sort((a, b) => b.at - a.at)
}

export async function listRecents(): Promise<Recent[]> {
  try {
    return sortRecents((await get<Recent[]>(KEY, db)) ?? [])
  } catch {
    return []
  }
}

async function update(change: (list: Recent[]) => Recent[]): Promise<void> {
  try {
    await set(KEY, change((await get<Recent[]>(KEY, db)) ?? []), db)
  } catch {
    // The index is a convenience: a blocked store only means no recents.
  }
}

export const recordRecent = (input: RecentInput) => update((list) => upsertRecent(list, input, Date.now()))

export const setPinned = (key: string, pinned: boolean) => update((list) => list.map((r) => (r.key === key ? { ...r, pinned } : r)))

export const removeRecent = (key: string) => update((list) => list.filter((r) => r.key !== key))

/** A Drive file as the home screen needs it; a subset of the Drive API's file. */
export interface DriveListing {
  id: string
  name: string
  modifiedTime: string
}

/**
 * Adds the Drive files this device has not opened yet to the local recents.
 * They have no source, so the home screen shows them without a thumbnail.
 */
export function mergeDriveFiles(list: Recent[], files: DriveListing[]): Recent[] {
  const known = new Set(list.map((r) => r.key))
  const added = files
    .filter((f) => !known.has(`drive:${f.id}`))
    .map<Recent>((f) => ({
      key: `drive:${f.id}`,
      kind: 'drive',
      driveId: f.id,
      name: f.name,
      title: f.name.replace(/\.draw\.ya?ml$/i, ''),
      source: '',
      at: Date.parse(f.modifiedTime) || 0,
      pinned: false,
    }))
  return sortRecents([...list, ...added])
}

const relative = new Intl.RelativeTimeFormat('es')
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86_400_000],
  ['month', 30 * 86_400_000],
  ['week', 7 * 86_400_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
]

/** "hace 2 horas", "ayer", "hace 1 semana", as on the home screen cards. */
export function relativeTime(at: number, now: number): string {
  const elapsed = now - at
  for (const [unit, ms] of UNITS) {
    if (elapsed < ms) continue
    const count = Math.floor(elapsed / ms)
    return unit === 'day' && count === 1 ? 'ayer' : relative.format(-count, unit)
  }
  return 'ahora mismo'
}
