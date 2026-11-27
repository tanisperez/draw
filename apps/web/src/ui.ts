import { create } from 'zustand'
import type { ImportResult } from '@pianta/core'

interface UiState {
  exportOpen: boolean
  paletteOpen: boolean
  /** A draw.io file read and waiting for the user to confirm the import. */
  drawioImport: ImportResult | null
  shareOpen: boolean
  /** Read-only view of a diagram opened from a share link. */
  viewer: boolean
}

/** Open dialogs, kept apart from the document state. */
export const useUi = create<UiState>()(() => ({ exportOpen: false, paletteOpen: false, drawioImport: null, shareOpen: false, viewer: false }))
