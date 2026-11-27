import { useEffect, useState } from 'react'
import { Dialog } from 'radix-ui'
import { cssPaint, parseDiagram, renderSvg, serializeDiagram, templates, type Diagram } from '@pianta/core'
import { layoutDiagram } from '../layout.ts'
import { hasUnsavedChanges, openSource, useDocument } from '../document.ts'
import { useUi } from '../ui.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

/** Template gallery from the "Plantillas, presentación y temas" board. */
export function TemplateGallery() {
  const open = useUi((s) => s.templatesOpen)
  return (
    <Dialog.Root open={open} onOpenChange={(value) => useUi.setState({ templatesOpen: value })}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim" />
        <Dialog.Content className="dialog templates-dialog" aria-describedby={undefined}>
          {open && <Gallery />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Each template arranged once with ELK; the layout is cached for the session. */
let laidOut: Promise<Map<string, Diagram>> | undefined
function arrangedTemplates(): Promise<Map<string, Diagram>> {
  laidOut ??= Promise.all(
    templates.map(async (t) => {
      const parsed = parseDiagram(t.source)
      if (!parsed.ok) throw new Error(`Template ${t.id} is invalid`)
      return [t.id, await layoutDiagram(parsed.diagram)] as const
    }),
  ).then((entries) => new Map(entries))
  return laidOut
}

function Gallery() {
  const [diagrams, setDiagrams] = useState<Map<string, Diagram> | null>(null)
  useEffect(() => {
    void arrangedTemplates().then(setDiagrams)
  }, [])

  const choose = (id: string) => {
    const diagram = diagrams?.get(id)
    if (!diagram) return
    if (hasUnsavedChanges() && !window.confirm('El diagrama actual tiene cambios sin guardar en un archivo. ¿Empezar desde la plantilla?')) return
    openSource(serializeDiagram(diagram), null)
    useDocument.setState({ savedSource: null })
    useUi.setState({ templatesOpen: false })
  }

  return (
    <>
      <header className="dialog-header">
        <Dialog.Title className="dialog-title">Nuevo desde plantilla</Dialog.Title>
        <Dialog.Close className="icon-button" aria-label="Cerrar">
          <Icon d={icons.close} />
        </Dialog.Close>
      </header>
      <ul className="templates-grid">
        {templates.map((t) => {
          const diagram = diagrams?.get(t.id)
          return (
            <li key={t.id}>
              <button type="button" className="template-card" disabled={!diagram} onClick={() => choose(t.id)}>
                <span
                  className="template-thumb"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={diagram ? { __html: renderSvg(diagram, { paint: cssPaint, padding: 16, animations: false, background: false }) } : undefined}
                />
                <strong>{t.name}</strong>
                <span>{t.description}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
