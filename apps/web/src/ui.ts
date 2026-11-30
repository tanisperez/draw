import { create } from 'zustand'
import type { ImportResult } from '@draw/core'
import type { DriveFile } from './drive/api.ts'

/** What a drag on empty canvas does: draw a selection box or move the view. */
export type Tool = 'select' | 'pan'

export type InspectorTab = 'properties' | 'comments'

/** Bottom sheet that stands in for a side panel on narrow screens. */
export type Sheet = 'library' | 'inspector'

const AUTHOR_KEY = 'draw.author'
const CODE_KEY = 'draw.code'
const LIBRARY_KEY = 'draw.library-width'
const INSPECTOR_KEY = 'draw.inspector-width'
const PANELS_KEY = 'draw.panels'

export const LIBRARY_WIDTH = { min: 200, max: 480, initial: 248 }
export const INSPECTOR_WIDTH = { min: 240, max: 560, initial: 296 }

/** Which side panels are open, stored as "library,inspector" (both open by default). */
function readPanels(): { libraryOpen: boolean; inspectorOpen: boolean } {
  const value = readStored(PANELS_KEY)
  if (value === null) return { libraryOpen: true, inspectorOpen: true }
  const open = value.split(',')
  return { libraryOpen: open.includes('library'), inspectorOpen: open.includes('inspector') }
}

interface UiState {
  inspectorTab: InspectorTab
  /** Node whose title is being edited in place on the canvas. */
  editingNode: string | null
  /** Whether the YAML code panel shows; hidden unless the user opens it. */
  codeOpen: boolean
  /** Width of the library panel in px, set by dragging its edge. */
  libraryWidth: number
  inspectorWidth: number
  /** The library folds away completely; the inspector folds to a narrow strip. */
  libraryOpen: boolean
  inspectorOpen: boolean
  /** Bottom sheet open on narrow screens; the side panels' own state is left alone. */
  sheet: Sheet | null
  /** Name signed on comments, remembered in this browser. */
  author: string
  tool: Tool
  exportOpen: boolean
  paletteOpen: boolean
  /** Where a component picked in the palette goes (diagram coordinates); null means the center of the view. */
  paletteAddAt: { x: number; y: number } | null
  /** A draw.io file read and waiting for the user to confirm the import. */
  drawioImport: ImportResult | null
  shareOpen: boolean
  templatesOpen: boolean
  historyOpen: boolean
  generateOpen: boolean
  /** List of Draw files in Drive (used when the Google Picker is not configured). */
  driveOpen: boolean
  /** Newer Drive version found while saving; the conflict dialog shows while set. */
  driveConflict: DriveFile | null
  /** The home screen with recents, opened on demand over the editor. */
  homeOpen: boolean
  /** Step being presented, or null when not presenting. */
  presenting: number | null
  /** Read-only view of a diagram opened from a share link. */
  viewer: boolean
}

/** Open dialogs, kept apart from the document state. */
export const useUi = create<UiState>()(() => ({ editingNode: null, codeOpen: readStored(CODE_KEY) === 'open', libraryWidth: clamp(Number(readStored(LIBRARY_KEY)) || LIBRARY_WIDTH.initial, LIBRARY_WIDTH), inspectorWidth: clamp(Number(readStored(INSPECTOR_KEY)) || INSPECTOR_WIDTH.initial, INSPECTOR_WIDTH), ...readPanels(), sheet: null, inspectorTab: 'properties', author: readAuthor(), tool: 'select', exportOpen: false, paletteOpen: false, paletteAddAt: null, drawioImport: null, shareOpen: false, templatesOpen: false, historyOpen: false, generateOpen: false, presenting: null, homeOpen: false, driveOpen: false, driveConflict: null, viewer: false }))

function readAuthor(): string {
  try {
    return localStorage.getItem(AUTHOR_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setAuthor(author: string): void {
  useUi.setState({ author })
  try {
    localStorage.setItem(AUTHOR_KEY, author)
  } catch {
    // Without storage the name lasts for this visit only.
  }
}

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Without storage the setting lasts for this visit.
  }
}

function clamp(width: number, range: { min: number; max: number }): number {
  return Math.round(Math.min(range.max, Math.max(range.min, width)))
}

export function setCodeOpen(open: boolean): void {
  useUi.setState({ editingNode: null, codeOpen: open })
  store(CODE_KEY, open ? 'open' : 'closed')
}

export function setLibraryWidth(width: number, persist = true): void {
  const value = clamp(width, LIBRARY_WIDTH)
  useUi.setState({ libraryWidth: value })
  if (persist) store(LIBRARY_KEY, String(value))
}

export function setInspectorWidth(width: number, persist = true): void {
  const value = clamp(width, INSPECTOR_WIDTH)
  useUi.setState({ inspectorWidth: value })
  if (persist) store(INSPECTOR_KEY, String(value))
}

export function setPanelOpen(panel: 'library' | 'inspector', open: boolean): void {
  useUi.setState(panel === 'library' ? { libraryOpen: open } : { inspectorOpen: open })
  const { libraryOpen, inspectorOpen } = useUi.getState()
  store(PANELS_KEY, [libraryOpen && 'library', inspectorOpen && 'inspector'].filter(Boolean).join(','))
}

/** Opens a bottom sheet, or closes it when it is already showing that content. */
export function toggleSheet(sheet: Sheet, tab?: InspectorTab): void {
  const state = useUi.getState()
  const showing = state.sheet === sheet && (tab === undefined || state.inspectorTab === tab)
  useUi.setState({ sheet: showing ? null : sheet, ...(tab && !showing ? { inspectorTab: tab } : {}) })
}

export function togglePanel(panel: 'library' | 'inspector'): void {
  const state = useUi.getState()
  setPanelOpen(panel, !(panel === 'library' ? state.libraryOpen : state.inspectorOpen))
}
