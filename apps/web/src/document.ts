import { create } from 'zustand'
import { createStore, get as idbGet, set as idbSet } from 'idb-keyval'
import { importDrawio, isDrawio, sampleDiagram } from '@draw/core'
import { useUi } from './ui.ts'
import { recordVersion } from './history.ts'
import { recordRecent } from './recents.ts'
import { NEW_DOCUMENT, useEditor } from './store.ts'
import { sourceFromFile } from './export.ts'

/** A document linked to a Google Drive file. */
export interface DriveLink {
  id: string
  name: string
  /** Content revision this copy last read or wrote; another one in Drive means a conflict. */
  revision: string
}

export type DriveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'conflict' | 'reconnect' | 'error'

/**
 * Where the current document lives: a local draft that is always kept up to
 * date in IndexedDB, and optionally a file on disk or in Google Drive.
 */
interface DocumentState {
  /** The Drive file this document is linked to; fileName and savedSource then refer to it. */
  drive: DriveLink | null
  driveStatus: DriveStatus
  driveError: string | null
  /** Handle of the file on disk, when the browser supports the File System Access API. */
  fileHandle: FileSystemFileHandle | null
  fileName: string | null
  /** Source as last written to (or read from) the file, to tell whether it has unsaved changes. */
  savedSource: string | null
  draft: 'saving' | 'saved' | 'error'
}

export const useDocument = create<DocumentState>()(() => ({
  drive: null,
  driveStatus: 'idle',
  driveError: null,
  fileHandle: null,
  fileName: null,
  savedSource: null,
  draft: 'saved',
}))

interface StoredDraft {
  source: string
  drive?: DriveLink | null
  fileHandle: FileSystemFileHandle | null
  fileName: string | null
  savedSource: string | null
}

const db = createStore('draw', 'drafts')
const DRAFT_KEY = 'current'
const AUTOSAVE_MS = 400

const yamlTypes: FilePickerAcceptType[] = [
  { description: 'Diagrama de Draw', accept: { 'application/yaml': ['.draw.yml', '.yaml', '.yml'] } },
]
const openTypes: FilePickerAcceptType[] = [
  {
    description: 'Diagrama de Draw, SVG exportado o draw.io',
    accept: { 'application/yaml': ['.draw.yml', '.yaml', '.yml'], 'image/svg+xml': ['.svg'], 'application/xml': ['.drawio', '.xml'] },
  },
]

/** Restores the last draft, if any. Called once before the first render. */
export async function restoreDraft(): Promise<void> {
  try {
    const draft = await idbGet<StoredDraft>(DRAFT_KEY, db)
    if (!draft) return
    useEditor.getState().load(draft.source)
    useDocument.setState({ drive: draft.drive ?? null, fileHandle: draft.fileHandle, fileName: draft.fileName, savedSource: draft.savedSource })
  } catch {
    // A missing or broken store just means starting from the sample.
  }
}

/** Keeps the draft in IndexedDB in step with every change. */
export function startAutosave(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  // A different document starts a version of its own instead of merging into the last one.
  let milestone = false
  const save = async () => {
    const { source } = useEditor.getState()
    const { drive, fileHandle, fileName, savedSource } = useDocument.getState()
    try {
      await idbSet(DRAFT_KEY, { source, drive, fileHandle, fileName, savedSource } satisfies StoredDraft, db)
      useDocument.setState({ draft: 'saved' })
      const { diagram, issues } = useEditor.getState()
      // Only valid documents go into the history.
      if (issues.length === 0) await recordVersion(source, diagram.title ?? 'sin-titulo', milestone)
      milestone = false
    } catch {
      useDocument.setState({ draft: 'error' })
    }
  }
  const schedule = () => {
    useDocument.setState({ draft: 'saving' })
    clearTimeout(timer)
    timer = setTimeout(save, AUTOSAVE_MS)
  }
  // Save once at start too, so a document loaded before autosave began is kept.
  schedule()
  const unsubEditor = useEditor.subscribe((state, prev) => {
    if (state.documentVersion !== prev.documentVersion) milestone = true
    if (state.source !== prev.source) schedule()
  })
  const unsubDocument = useDocument.subscribe((state, prev) => {
    if (state.fileHandle !== prev.fileHandle || state.savedSource !== prev.savedSource || state.drive !== prev.drive) schedule()
  })
  return () => {
    clearTimeout(timer)
    unsubEditor()
    unsubDocument()
  }
}

export function hasUnsavedChanges(): boolean {
  const { source, diagram } = useEditor.getState()
  const { savedSource } = useDocument.getState()
  if (savedSource === null) return diagram.nodes.length > 0
  return source !== savedSource
}

export function newDocument(): void {
  if (hasUnsavedChanges() && !window.confirm('El diagrama actual tiene cambios sin guardar en un archivo. ¿Empezar uno nuevo?')) return
  useEditor.getState().load(NEW_DOCUMENT)
  useDocument.setState({ drive: null, driveStatus: 'idle', fileHandle: null, fileName: null, savedSource: null })
}

export function openSample(): void {
  if (hasUnsavedChanges() && !window.confirm('El diagrama actual tiene cambios sin guardar en un archivo. ¿Abrir el ejemplo?')) return
  openSource(sampleDiagram, null)
  useDocument.setState({ savedSource: null })
}

/**
 * Opens a file's text: YAML directly, or the diagram embedded in an exported SVG.
 * An SVG keeps no file link, since saving must write YAML.
 */
export function openText(name: string, text: string, handle: FileSystemFileHandle | null = null): boolean {
  if (/\.(drawio|xml)$/i.test(name) || isDrawio(text)) {
    // draw.io files go through the import dialog, which shows what was converted.
    importDrawio(text, name)
      .then((result) => useUi.setState({ drawioImport: result }))
      .catch((error: unknown) => window.alert(`No se pudo importar ${name}: ${error instanceof Error ? error.message : String(error)}`))
    return true
  }
  const source = sourceFromFile(name, text)
  if (source === undefined) {
    window.alert(`${name} no contiene un diagrama de Draw.`)
    return false
  }
  if (source === text) openSource(source, name, handle)
  else {
    openSource(source, null)
    useDocument.setState({ savedSource: null })
  }
  return true
}

/** Opens a text source as the current document. Any Drive link is dropped; Drive opens set it again. */
export function openSource(source: string, fileName: string | null, fileHandle: FileSystemFileHandle | null = null): void {
  useEditor.getState().load(source)
  useDocument.setState({ drive: null, driveStatus: 'idle', driveError: null, fileHandle, fileName, savedSource: source })
  if (fileName) rememberFile(fileName, fileHandle)
}

/** Adds the current document, as a file on disk, to the home screen's recents. */
function rememberFile(name: string, fileHandle: FileSystemFileHandle | null): void {
  const { source, diagram } = useEditor.getState()
  void recordRecent({ kind: 'file', name, title: diagram.title ?? 'sin-titulo', source, fileHandle })
}

export async function openFile(): Promise<void> {
  if (hasUnsavedChanges() && !window.confirm('El diagrama actual tiene cambios sin guardar en un archivo. ¿Abrir otro?')) return
  if (window.showOpenFilePicker) {
    try {
      const [handle] = await window.showOpenFilePicker({ types: openTypes, id: 'draw' })
      const file = await handle.getFile()
      openText(file.name, await file.text(), handle)
    } catch (error) {
      if (!isAbort(error)) throw error
    }
    return
  }
  const file = await pickWithInput()
  if (file) openText(file.name, await file.text())
}

/** Saves to the current file, or asks where to save when there is none (or `as` is set). */
export async function saveFile(as = false): Promise<void> {
  const { source, diagram } = useEditor.getState()
  const { fileHandle } = useDocument.getState()
  const suggestedName = `${diagram.title ?? 'sin-titulo'}.draw.yml`

  if (window.showSaveFilePicker) {
    try {
      let handle = as ? null : fileHandle
      if (handle && (await handle.queryPermission?.({ mode: 'readwrite' })) !== 'granted') {
        if ((await handle.requestPermission?.({ mode: 'readwrite' })) !== 'granted') handle = null
      }
      handle ??= await window.showSaveFilePicker({ types: yamlTypes, suggestedName, id: 'draw' })
      const writable = await handle.createWritable()
      await writable.write(source)
      await writable.close()
      // Saving to disk moves the document there; it is no longer linked to Drive.
      useDocument.setState({ drive: null, driveStatus: 'idle', fileHandle: handle, fileName: handle.name, savedSource: source })
      rememberFile(handle.name, handle)
    } catch (error) {
      if (!isAbort(error)) throw error
    }
    return
  }

  // Browsers without the API get a download; there is no file to keep writing to.
  download(new Blob([source], { type: 'application/yaml' }), suggestedName)
  useDocument.setState({ drive: null, driveStatus: 'idle', fileName: suggestedName, savedSource: source })
  rememberFile(suggestedName, null)
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function pickWithInput(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.yaml,.yml,.svg,.drawio,.xml,application/yaml,image/svg+xml'
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null))
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}

interface LaunchParams {
  files: FileSystemFileHandle[]
}

/** When the installed app is chosen to open a .draw.yml file, load it. */
export function handleLaunchFiles(): void {
  const queue = (window as unknown as { launchQueue?: { setConsumer(consumer: (params: LaunchParams) => void): void } }).launchQueue
  queue?.setConsumer(async ({ files }) => {
    const handle = files[0]
    if (!handle) return
    const file = await handle.getFile()
    openText(file.name, await file.text(), handle)
  })
}
