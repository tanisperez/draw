import { create } from 'zustand'
import type { ImportResult } from '@pianta/core'

/** What a drag on empty canvas does: draw a selection box or move the view. */
export type Tool = 'select' | 'pan'

interface UiState {
  tool: Tool
  exportOpen: boolean
  paletteOpen: boolean
  /** A draw.io file read and waiting for the user to confirm the import. */
  drawioImport: ImportResult | null
  shareOpen: boolean
  templatesOpen: boolean
  historyOpen: boolean
  generateOpen: boolean
  /** Step being presented, or null when not presenting. */
  presenting: number | null
  /** Read-only view of a diagram opened from a share link. */
  viewer: boolean
}

/** Open dialogs, kept apart from the document state. */
export const useUi = create<UiState>()(() => ({ tool: 'select', exportOpen: false, paletteOpen: false, drawioImport: null, shareOpen: false, templatesOpen: false, historyOpen: false, generateOpen: false, presenting: null, viewer: false }))
