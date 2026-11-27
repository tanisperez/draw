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
import { App } from './App.tsx'
import { restoreDraft, startAutosave } from './document.ts'
import { categoryCss } from '@pianta/core'

// Category colors come from core, the same values the exports use.
const categoryStyle = document.createElement('style')
categoryStyle.textContent = categoryCss()
document.head.append(categoryStyle)

await restoreDraft()
startAutosave()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
