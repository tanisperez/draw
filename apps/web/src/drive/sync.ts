import { useEditor } from '../store.ts'
import { hasUnsavedChanges, openText, useDocument } from '../document.ts'
import { useUi } from '../ui.ts'
import { accessToken, disconnect } from './auth.ts'
import { createFile, download, getMetadata, saveDecision, updateFile, type DriveFile } from './api.ts'
import { pick } from './picker.ts'
import { recordRecent } from '../recents.ts'

/**
 * Opening, saving and autosaving to Google Drive, on top of the local draft:
 * the draft is always saved first, Drive gets the same text when it can.
 */

const AUTOSAVE_MS = 3000

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const fileName = (title: string | undefined) => `${(title ?? 'sin-titulo').replace(/[\\/:*?"<>|]+/g, '-')}.draw.yml`

function link(file: DriveFile, source: string) {
  useDocument.setState({
    drive: { id: file.id, name: file.name, revision: file.headRevisionId ?? '' },
    driveStatus: 'saved',
    driveError: null,
    fileHandle: null,
    fileName: file.name,
    savedSource: source,
  })
  const title = useEditor.getState().diagram.title ?? 'sin-titulo'
  void recordRecent({ kind: 'drive', driveId: file.id, name: file.name, title, source })
}

/** Loads a Drive file into the editor and links the document to it. */
export async function openDriveFile(file: { id: string; name: string }): Promise<void> {
  const token = await accessToken(true)
  const [meta, text] = await Promise.all([getMetadata(token, file.id), download(token, file.id)])
  if (!openText(meta.name, text)) return
  link(meta, useEditor.getState().source)
}

/**
 * File menu "Abrir desde Google Drive": the list of Draw files, which needs no
 * API key; the Google Picker is offered there for any other file. The token is
 * asked for here, within the click, so Google's popup is not blocked.
 */
export async function openFromDrive(): Promise<void> {
  if (hasUnsavedChanges() && !window.confirm('El diagrama actual tiene cambios sin guardar en un archivo. ¿Abrir otro?')) return
  try {
    await accessToken(true)
    useUi.setState({ driveOpen: true })
  } catch (error) {
    window.alert(`No se pudo abrir desde Google Drive: ${message(error)}`)
  }
}

/** Any Drive file chosen with the Google Picker; picking it also grants Draw access to it. */
export async function openWithPicker(): Promise<void> {
  try {
    const chosen = await pick(await accessToken(true), 'file')
    if (chosen) await openDriveFile(chosen)
  } catch (error) {
    window.alert(`No se pudo abrir desde Google Drive: ${message(error)}`)
  }
}

/**
 * Saves to the linked Drive file, or creates one in "Mi unidad" when there is
 * none or `as` is set. It can be moved to any folder in Drive afterwards; Draw
 * keeps access to it.
 */
export async function saveToDrive(as = false): Promise<void> {
  const { source, diagram, issues } = useEditor.getState()
  if (issues.length > 0) {
    window.alert('Corrige los errores del código antes de guardar en Drive.')
    return
  }
  const { drive } = useDocument.getState()
  try {
    const token = await accessToken(true)
    if (drive && !as) {
      await upload(token, drive.id, drive.revision, source, true)
      return
    }
    useDocument.setState({ driveStatus: 'saving' })
    link(await createFile(token, fileName(diagram.title), source), source)
  } catch (error) {
    useDocument.setState({ driveStatus: 'error', driveError: message(error) })
  }
}

/** Overwrites the Drive file unless someone saved a newer version meanwhile. */
async function upload(token: string, id: string, baseRevision: string | undefined, source: string, interactive: boolean): Promise<void> {
  useDocument.setState({ driveStatus: 'saving', driveError: null })
  const remote = await getMetadata(token, id)
  if (saveDecision(baseRevision ?? null, remote) === 'conflict') {
    useDocument.setState({ driveStatus: 'conflict' })
    useUi.setState({ driveConflict: remote })
    return
  }
  const saved = await updateFile(token, id, source)
  // The user may have kept typing during the upload: only mark what was sent as saved.
  link(saved, source)
  if (interactive) useUi.setState({ driveConflict: null })
}

/** Conflict choices from the design: keep mine, use Drive's, or save mine as a copy. */
export async function resolveConflict(choice: 'mine' | 'drive' | 'copy'): Promise<void> {
  const { drive } = useDocument.getState()
  const remote = useUi.getState().driveConflict
  if (!drive || !remote) return
  useUi.setState({ driveConflict: null })
  try {
    const token = await accessToken(true)
    const { source, diagram } = useEditor.getState()
    if (choice === 'mine') {
      link(await updateFile(token, drive.id, source), source)
    } else if (choice === 'drive') {
      await openDriveFile({ id: drive.id, name: drive.name })
    } else {
      const copy = await createFile(token, fileName(`${diagram.title ?? 'sin-titulo'} (1)`), source, remote.parents?.[0])
      link(copy, source)
    }
  } catch (error) {
    useDocument.setState({ driveStatus: 'error', driveError: message(error) })
  }
}

export function disconnectDrive(): void {
  disconnect()
  useDocument.setState({ driveStatus: useDocument.getState().drive ? 'reconnect' : 'idle' })
}

/**
 * Uploads changes to the linked Drive file a few seconds after editing stops.
 * Offline, it waits for the connection; when the token cannot be renewed
 * silently, it asks to connect again instead of opening popups on its own.
 */
export function startDriveAutosave(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const run = async () => {
    const { drive, savedSource, driveStatus } = useDocument.getState()
    const { source, issues } = useEditor.getState()
    if (!drive || source === savedSource || issues.length > 0 || driveStatus === 'conflict') return
    if (!navigator.onLine) {
      useDocument.setState({ driveStatus: 'offline' })
      return
    }
    try {
      const token = await accessToken(false)
      await upload(token, drive.id, drive.revision, source, false)
    } catch (error) {
      useDocument.setState({ driveStatus: 'reconnect', driveError: message(error) })
    }
  }
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void run(), AUTOSAVE_MS)
  }
  const unsubscribe = useEditor.subscribe((state, prev) => {
    if (state.source !== prev.source && useDocument.getState().drive) schedule()
  })
  // A draft restored with changes not yet in Drive tries right away: without a Google
  // session the badge offers to connect again instead of waiting for the next edit.
  if (useDocument.getState().drive) schedule()
  window.addEventListener('online', schedule)
  return () => {
    clearTimeout(timer)
    unsubscribe()
    window.removeEventListener('online', schedule)
  }
}
