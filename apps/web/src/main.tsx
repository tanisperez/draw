import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/geist/400.css'
import '@fontsource/geist/500.css'
import '@fontsource/geist/600.css'
import '@fontsource/geist/700.css'
import '@fontsource/geist-mono/400.css'
import '@fontsource/geist-mono/500.css'
import '@xyflow/react/style.css'
import './styles/tokens.css'
import './styles/app.css'
import { Root } from './Root.tsx'
import { handleLaunchFiles, restoreDraft, startAutosave } from './document.ts'
import { startDriveAutosave } from './drive/sync.ts'
import { driveAvailable, preloadDriveAuth, renewOnInteraction } from './drive/auth.ts'
import { categoryCss, decodeShareFragment, diagramThemeCss } from '@draw/core'
import { useEditor } from './store.ts'
import { useUi } from './ui.ts'
import { initTheme } from './theme.ts'
import { registerSW } from 'virtual:pwa-register'

initTheme()

// Category colors come from core, the same values the exports use.
const categoryStyle = document.createElement('style')
// After them, the variables that redraw the canvas in a diagram's own theme.
categoryStyle.textContent = categoryCss() + diagramThemeCss()
document.head.append(categoryStyle)

// A share link opens a read-only view and leaves the local draft alone.
const shared = await decodeShareFragment(location.hash)
if (shared !== undefined) {
  useEditor.getState().load(shared)
  useUi.setState({ viewer: true })
} else {
  await restoreDraft()
  startAutosave()
  if (driveAvailable()) {
    startDriveAutosave()
    preloadDriveAuth()
    renewOnInteraction()
  }
  handleLaunchFiles()
}
// Offline support: the service worker updates itself in the background.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
