import { create } from 'zustand'

/**
 * Light or dark: follows the system until the user picks one with the top bar
 * button. The choice is a data-theme attribute on <html>; the CSS does the rest.
 */
export type ThemeChoice = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = 'draw.theme'
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : undefined

function readChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

const systemTheme = (): Theme => (media?.matches ? 'dark' : 'light')

export const useTheme = create<{ choice: ThemeChoice; system: Theme }>()(() => ({ choice: readChoice(), system: systemTheme() }))

/** The theme on screen now. */
export const effectiveTheme = (): Theme => {
  const { choice, system } = useTheme.getState()
  return choice === 'system' ? system : choice
}

export function setThemeChoice(choice: ThemeChoice): void {
  useTheme.setState({ choice })
  try {
    if (choice === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // Without storage the choice lasts for this visit.
  }
  apply()
}

/** Switches to the other theme. */
export function toggleTheme(): void {
  setThemeChoice(effectiveTheme() === 'dark' ? 'light' : 'dark')
}

function apply(): void {
  const { choice } = useTheme.getState()
  if (choice === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = choice
}

/** Applies the stored choice and follows system changes. Called before the first render. */
export function initTheme(): void {
  apply()
  media?.addEventListener('change', () => useTheme.setState({ system: systemTheme() }))
}
