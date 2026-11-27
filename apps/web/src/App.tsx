import { ReactFlowProvider } from '@xyflow/react'
import { TopBar } from './components/TopBar.tsx'
import { ToolRail } from './components/ToolRail.tsx'
import { Library } from './components/Library.tsx'
import { Canvas } from './canvas/Canvas.tsx'
import { Inspector } from './components/Inspector.tsx'
import { CodePanel } from './components/CodePanel.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { useShortcuts } from './shortcuts.ts'
import { PanelResizer } from './components/PanelResizer.tsx'
import { INSPECTOR_WIDTH, LIBRARY_WIDTH, setInspectorWidth, setLibraryWidth, useUi } from './ui.ts'
import type { CSSProperties } from 'react'

export function App() {
  useShortcuts()
  const codeOpen = useUi((s) => s.codeOpen)
  const { libraryWidth, inspectorWidth, libraryOpen, inspectorOpen } = useUi()
  // Folded, the library takes no room and the inspector keeps a narrow strip.
  const columns = { '--library-col': libraryOpen ? `${libraryWidth}px` : '0px', '--inspector-col': inspectorOpen ? `${inspectorWidth}px` : '40px' }
  return (
    <ReactFlowProvider>
      <div className={codeOpen ? 'editor' : 'editor code-hidden'} style={columns as CSSProperties}>
        <TopBar />
        <ToolRail />
        {libraryOpen && <Library />}
        {libraryOpen && <PanelResizer side="left" label="Ancho de la biblioteca" width={libraryWidth} range={LIBRARY_WIDTH} onResize={setLibraryWidth} />}
        <main className="editor-canvas" aria-label="Lienzo">
          <Canvas />
        </main>
        <Inspector />
        {inspectorOpen && <PanelResizer side="right" label="Ancho de las propiedades" width={inspectorWidth} range={INSPECTOR_WIDTH} onResize={setInspectorWidth} />}
        {codeOpen && <CodePanel />}
        <StatusBar showCode />
      </div>
    </ReactFlowProvider>
  )
}
