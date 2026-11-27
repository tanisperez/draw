import { create } from 'zustand'

/** Open dialogs, kept apart from the document state. */
export const useUi = create<{ exportOpen: boolean; paletteOpen: boolean }>()(() => ({ exportOpen: false, paletteOpen: false }))
