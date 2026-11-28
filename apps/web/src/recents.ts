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
