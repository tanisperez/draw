import { useState } from 'react'
import { Dialog } from 'radix-ui'
import { componentInfo, cssPaint, iconMarkup, serializeDiagram, type ImportResult } from '@draw/core'
import { useUi } from '../ui.ts'
import { useEditor } from '../store.ts'
import { openSource, useDocument } from '../document.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

/** Migration report for a draw.io file, from the "Importar draw.io y compartir" board. */
export function ImportDialog() {
  const result = useUi((s) => s.drawioImport)
  const close = () => useUi.setState({ drawioImport: null })
  return (
    <Dialog.Root open={result !== null} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim" />
        <Dialog.Content className="dialog import-dialog" aria-describedby={undefined}>
          {result && <ImportBody result={result} close={close} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function ImportBody({ result, close }: { result: ImportResult; close: () => void }) {
  const { report, diagram } = result
  const [keepPositions, setKeepPositions] = useState(true)
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
  const lines: { tone: 'ok' | 'warn' | 'info'; text: string }[] = [
    { tone: 'ok', text: `${plural(report.converted, 'forma convertida', 'formas convertidas')} a componentes de Draw` },
    ...(report.containers ? [{ tone: 'ok' as const, text: `${plural(report.containers, 'contenedor anidado', 'contenedores anidados')} con su jerarquía` }] : []),
    { tone: 'ok', text: `${plural(report.edges, 'conexión clasificada', 'conexiones clasificadas')} por su trazo y sus flechas` },
    ...(report.unmapped ? [{ tone: 'warn' as const, text: `${plural(report.unmapped, 'forma sin equivalente: se importa', 'formas sin equivalente: se importan')} como rectángulo con su etiqueta` }] : []),
    ...(report.images ? [{ tone: 'warn' as const, text: `${plural(report.images, 'imagen incrustada: se omite', 'imágenes incrustadas: se omiten')}` }] : []),
    ...(report.skippedEdges ? [{ tone: 'warn' as const, text: `${plural(report.skippedEdges, 'conexión sin origen o destino: se omite', 'conexiones sin origen o destino: se omiten')}` }] : []),
    ...(report.pages > 1 ? [{ tone: 'info' as const, text: `Se importa la primera de ${report.pages} páginas` }] : []),
  ]

  const run = async () => {
    openSource(serializeDiagram(diagram), null)
    useDocument.setState({ savedSource: null })
    close()
    if (!keepPositions) await useEditor.getState().autolayout()
  }

  return (
    <>
      <header className="dialog-header">
        <Dialog.Title className="dialog-title">Importar desde draw.io</Dialog.Title>
        <Dialog.Close className="icon-button" aria-label="Cerrar">
          <Icon d={icons.close} />
        </Dialog.Close>
      </header>
      <div className="import-body">
        <div className="import-file">
          <Icon d={icons.file} />
          <div>
            <strong>{report.fileName}</strong>
            <span>
              {report.elements} elementos · {report.pages} {report.pages === 1 ? 'página' : 'páginas'}
            </span>
          </div>
          <span className="badge tone-success">
            <span className="dot" />
            Leído sin errores
          </span>
        </div>
        <ul className="import-report">
          {lines.map((line) => (
            <li key={line.text} className={`tone-${line.tone}`}>
              <span className="dot" />
              {line.text}
            </li>
          ))}
        </ul>
        <h3 className="section-title">Cómo se traducen las formas</h3>
        <table className="import-map">
          <tbody>
            {report.mappings.map((m) => (
              <tr key={m.from}>
                <td>{m.from}</td>
                <td>
                  <span className="import-target">
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconMarkup(m.to, cssPaint, 0, 0, 20) }} />
                    {componentInfo(m.to).name}
                  </span>
                </td>
                <td className="import-code">
                  <code>{m.to}</code>
                </td>
                <td className="import-count">{m.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <label className="check">
          <input type="checkbox" checked={keepPositions} onChange={(e) => setKeepPositions(e.target.checked)} />
          <span>Conservar posiciones (si no, se ordena con autolayout)</span>
        </label>
      </div>
      <footer className="dialog-footer">
        <button type="button" className="button secondary" onClick={close}>
          Cancelar
        </button>
        <button type="button" className="button primary" onClick={() => void run()}>
          Importar
        </button>
      </footer>
    </>
  )
}
