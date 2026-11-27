import { create } from 'zustand'
import type { ImportResult } from '@draw/core'
import type { DriveFile } from './drive/api.ts'

/** What a drag on empty canvas does: draw a selection box or move the view. */
export type Tool = 'select' | 'pan'

export type InspectorTab = 'properties' | 'comments'

const AUTHOR_KEY = 'draw.author'
const CODE_KEY = 'draw.code'
const LIBRARY_KEY = 'draw.library-width'

export const LIBRARY_WIDTH = { min: 200, max: 480, initial: 248 }

interface UiState {
  inspectorTab: InspectorTab
  /** Whether the YAML code panel shows; hidden unless the user opens it. */
  codeOpen: boolean
  /** Width of the library panel in px, set by dragging its edge. */
  libraryWidth: number
  /** Name signed on comments, remembered in this browser. */
  author: string
  tool: Tool
  exportOpen: boolean
  paletteOpen: boolean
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
  /** Step being presented, or null when not presenting. */
  presenting: number | null
  /** Read-only view of a diagram opened from a share link. */
  viewer: boolean
}

/** Open dialogs, kept apart from the document state. */
export const useUi = create<UiState>()(() => ({ codeOpen: readStored(CODE_KEY) === 'open', libraryWidth: clampLibrary(Number(readStored(LIBRARY_KEY)) || LIBRARY_WIDTH.initial), inspectorTab: 'properties', author: readAuthor(), tool: 'select', exportOpen: false, paletteOpen: false, drawioImport: null, shareOpen: false, templatesOpen: false, historyOpen: false, generateOpen: false, presenting: null, driveOpen: false, driveConflict: null, viewer: false }))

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

function clampLibrary(width: number): number {
  return Math.round(Math.min(LIBRARY_WIDTH.max, Math.max(LIBRARY_WIDTH.min, width)))
}

export function setCodeOpen(open: boolean): void {
  useUi.setState({ codeOpen: open })
  store(CODE_KEY, open ? 'open' : 'closed')
}

export function setLibraryWidth(width: number, persist = true): void {
  const value = clampLibrary(width)
  useUi.setState({ libraryWidth: value })
  if (persist) store(LIBRARY_KEY, String(value))
}
