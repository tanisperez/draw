import { ReactFlowProvider } from '@xyflow/react'
import { TopBar } from './components/TopBar.tsx'
import { ToolRail } from './components/ToolRail.tsx'
import { Library } from './components/Library.tsx'
import { Canvas } from './canvas/Canvas.tsx'
import { Inspector } from './components/Inspector.tsx'
import { CodePanel } from './components/CodePanel.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { useShortcuts } from './shortcuts.ts'
import { LibraryResizer } from './components/LibraryResizer.tsx'
import { useUi } from './ui.ts'
import type { CSSProperties } from 'react'

export function App() {
  useShortcuts()
  const codeOpen = useUi((s) => s.codeOpen)
  const libraryWidth = useUi((s) => s.libraryWidth)
  return (
    <ReactFlowProvider>
      <div className={codeOpen ? 'editor' : 'editor code-hidden'} style={{ '--library-width': `${libraryWidth}px` } as CSSProperties}>
        <TopBar />
        <ToolRail />
        <Library />
        <LibraryResizer />
        <main className="editor-canvas" aria-label="Lienzo">
          <Canvas />
        </main>
        <Inspector />
        {codeOpen && <CodePanel />}
        <StatusBar showCode />
      </div>
    </ReactFlowProvider>
  )
}
