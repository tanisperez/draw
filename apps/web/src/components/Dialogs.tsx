import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { useUi } from '../ui.ts'

/**
 * Every dialog, loaded the first time it opens. Their code (CodeMirror-free but
 * with core exporters, ELK layouts, the Drive client...) stays out of the first
 * download, so the canvas paints sooner (GitHub #30).
 */
const named = <K extends string>(load: () => Promise<Record<K, ComponentType<never>>>, name: K) =>
  lazy(() => load().then((module) => ({ default: module[name] as ComponentType<object> })))

const ExportDialog = lazy(() => import('./ExportDialog.tsx').then((m) => ({ default: m.ExportDialog })))
const CommandPalette = lazy(() => import('./CommandPalette.tsx').then((m) => ({ default: m.CommandPalette })))
const ImportDialog = named(() => import('./ImportDialog.tsx'), 'ImportDialog')
const ShareDialog = named(() => import('./ShareDialog.tsx'), 'ShareDialog')
const TemplateGallery = named(() => import('./TemplateGallery.tsx'), 'TemplateGallery')
const HistoryDialog = named(() => import('./HistoryDialog.tsx'), 'HistoryDialog')
const GenerateDialog = named(() => import('./GenerateDialog.tsx'), 'GenerateDialog')
const DriveFilesDialog = named(() => import('./DriveDialogs.tsx'), 'DriveFilesDialog')
const Home = named(() => import('./Home.tsx'), 'Home')
const DriveConflictDialog = named(() => import('./DriveDialogs.tsx'), 'DriveConflictDialog')

function When({ open, component: Component }: { open: boolean; component: LazyExoticComponent<ComponentType<object>> }) {
  if (!open) return null
  return (
    <Suspense fallback={null}>
      <Component />
    </Suspense>
  )
}

export function Dialogs() {
  const ui = useUi()
  return (
    <>
      {ui.exportOpen && (
        <Suspense fallback={null}>
          <ExportDialog open onOpenChange={(open) => useUi.setState({ exportOpen: open })} />
        </Suspense>
      )}
      {ui.paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette open onOpenChange={(open) => useUi.setState(open ? { paletteOpen: true } : { paletteOpen: false, paletteAddAt: null })} />
        </Suspense>
      )}
      <When open={ui.drawioImport !== null} component={ImportDialog} />
      <When open={ui.shareOpen} component={ShareDialog} />
      <When open={ui.templatesOpen} component={TemplateGallery} />
      <When open={ui.historyOpen} component={HistoryDialog} />
      <When open={ui.generateOpen} component={GenerateDialog} />
      <When open={ui.driveOpen} component={DriveFilesDialog} />
      <When open={ui.driveConflict !== null} component={DriveConflictDialog} />
      <When open={ui.homeOpen} component={Home} />
    </>
  )
}
