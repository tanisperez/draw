import { App } from './App.tsx'
import { Viewer } from './Viewer.tsx'
import { useUi } from './ui.ts'
import { Presenter } from './Presenter.tsx'

export function Root() {
  const viewer = useUi((s) => s.viewer)
  return (
    <>
      {viewer ? <Viewer /> : <App />}
      <Presenter />
    </>
  )
}
