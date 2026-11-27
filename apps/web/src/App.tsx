import { ReactFlowProvider } from '@xyflow/react'
import { TopBar } from './components/TopBar.tsx'
import { ToolRail } from './components/ToolRail.tsx'
import { Library } from './components/Library.tsx'
import { Canvas } from './canvas/Canvas.tsx'
import { Inspector } from './components/Inspector.tsx'
import { CodePanel } from './components/CodePanel.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { useShortcuts } from './shortcuts.ts'

export function App() {
  useShortcuts()
  return (
    <ReactFlowProvider>
      <div className="editor">
        <TopBar />
        <ToolRail />
        <Library />
        <main className="editor-canvas" aria-label="Lienzo">
          <Canvas />
        </main>
        <Inspector />
        <CodePanel />
        <StatusBar />
      </div>
    </ReactFlowProvider>
  )
}
