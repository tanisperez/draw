import { useEffect, useState } from 'react'
import { Dialog } from 'radix-ui'
import { encodeShareFragment } from '@draw/core'
import { useEditor } from '../store.ts'
import { useUi } from '../ui.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

/** Links above this length may be cut by chat apps and some browsers. */
const LINK_LIMIT = 12000

/** Share dialog from the "Importar draw.io y compartir" board: the diagram travels in the link. */
export function ShareDialog() {
  const open = useUi((s) => s.shareOpen)
  return (
    <Dialog.Root open={open} onOpenChange={(value) => useUi.setState({ shareOpen: value })}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim" />
        <Dialog.Content className="dialog share-dialog" aria-describedby={undefined}>
          {open && <ShareBody />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function ShareBody() {
  const source = useEditor((s) => s.source)
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    void encodeShareFragment(source).then((fragment) => {
      if (!cancelled) setLink(`${location.origin}/#${fragment}`)
    })
    return () => {
      cancelled = true
    }
  }, [source])

  const tooLong = link !== null && link.length > LINK_LIMIT
  const copy = async () => {
    if (!link) return
    await navigator.clipboard.writeText(link)
    setCopied(true)
  }

  return (
    <>
      <header className="dialog-header">
        <Dialog.Title className="dialog-title">Compartir</Dialog.Title>
        <Dialog.Close className="icon-button" aria-label="Cerrar">
          <Icon d={icons.close} />
        </Dialog.Close>
      </header>
      <div className="share-body">
        <div className="share-option">
          <strong>Enlace con el diagrama dentro</strong>
          <span>El diagrama viaja en la dirección (#d=…). No se sube a ningún sitio: quien lo abra lo ve en modo lectura y puede abrirlo en su propio Draw.</span>
        </div>
        <div className="share-link">
          <input readOnly value={link ?? 'Generando…'} aria-label="Enlace para compartir" onFocus={(e) => e.target.select()} />
          <button type="button" className="button primary" disabled={!link} onClick={() => void copy()}>
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
        {link && (
          <p className={tooLong ? 'field-note share-warning' : 'field-note'}>
            {(link.length / 1000).toFixed(1).replace('.', ',')} mil caracteres ·{' '}
            {tooLong ? 'demasiado largo para algunas apps: comparte mejor el archivo o una imagen SVG' : `cabe en un enlace hasta unos ${LINK_LIMIT.toLocaleString('es')} caracteres`}
          </p>
        )}
        <div className="share-option">
          <strong>Imagen SVG para incrustar</strong>
          <span>Un SVG exportado conserva las animaciones y lleva el diagrama dentro para volver a editarlo.</span>
          <button
            type="button"
            className="button secondary"
            onClick={() => useUi.setState({ shareOpen: false, exportOpen: true })}
          >
            Exportar SVG…
          </button>
        </div>
      </div>
    </>
  )
}
