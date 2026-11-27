import { useMemo, useState } from 'react'
import { Dialog } from 'radix-ui'
import { useEditor } from '../store.ts'
import { download } from '../document.ts'
import { exportSvg, svgToPng } from '../export.ts'
import { THEMES, exportDrawio, exportMermaid, type ThemeId } from '@pianta/core'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

type Format = 'svg' | 'png' | 'drawio' | 'mermaid'

const EXTENSIONS: Record<Format, string> = { svg: 'svg', png: 'png', drawio: 'drawio', mermaid: 'mmd' }

const prefersDark = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches

/** Export dialog from the "Archivo, exportación y versiones" board: everything runs in the browser. */
export function ExportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim" />
        <Dialog.Content className="dialog export-dialog" aria-describedby={undefined}>
          {open && <ExportBody onDone={() => onOpenChange(false)} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function ExportBody({ onDone }: { onDone: () => void }) {
  const diagram = useEditor((s) => s.diagram)
  const source = useEditor((s) => s.source)
  const selected = useEditor((s) => s.selection.nodes)
  const [format, setFormat] = useState<Format>('svg')
  const [scale, setScale] = useState(2)
  const [onlySelection, setOnlySelection] = useState(false)
  const [withLegend, setWithLegend] = useState(diagram.legend !== undefined)
  const [options, setOptions] = useState<{ theme: ThemeId; transparent: boolean; embed: boolean; animations: boolean }>(() => ({
    theme: prefersDark() ? 'dark' : 'light',
    transparent: false,
    embed: true,
    animations: true,
  }))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const svg = useMemo(
    () => exportSvg(diagram, source, { ...options, only: onlySelection ? selected : [], legend: withLegend ? (diagram.legend ?? 'bottom-left') : undefined }),
    [diagram, source, options, onlySelection, selected, withLegend],
  )
  const preview = useMemo(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, [svg])
  const width = Number(/width="(\d+)"/.exec(svg)?.[1] ?? 0)
  const height = Number(/height="(\d+)"/.exec(svg)?.[1] ?? 0)
  const factor = format === 'png' ? scale : 1
  const name = diagram.title ?? 'sin-titulo'

  const set = <K extends keyof typeof options>(key: K, value: (typeof options)[K]) => setOptions((o) => ({ ...o, [key]: value }))

  const isText = format === 'drawio' || format === 'mermaid'
  const text = useMemo(() => (format === 'drawio' ? exportDrawio(diagram) : format === 'mermaid' ? exportMermaid(diagram) : ''), [format, diagram])

  const run = async (action: 'download' | 'copy') => {
    setBusy(true)
    setMessage(null)
    try {
      if (isText) {
        if (action === 'download') {
          download(new Blob([text], { type: format === 'drawio' ? 'application/xml' : 'text/plain' }), `${name}.${EXTENSIONS[format]}`)
          onDone()
        } else {
          await navigator.clipboard.writeText(text)
          setMessage('Texto copiado al portapapeles.')
        }
        return
      }
      const blob = format === 'svg' ? new Blob([svg], { type: 'image/svg+xml' }) : await svgToPng(svg, scale)
      if (action === 'download') {
        download(blob, `${name}.${EXTENSIONS[format]}`)
        onDone()
      } else {
        const png = format === 'png' ? blob : await svgToPng(svg, scale)
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
        setMessage('Imagen copiada al portapapeles.')
      }
    } catch (error) {
      setMessage(`No se pudo exportar: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="dialog-header">
        <Dialog.Title className="dialog-title">Exportar</Dialog.Title>
        <Dialog.Close className="icon-button" aria-label="Cerrar">
          <Icon d={icons.close} />
        </Dialog.Close>
      </header>
      <div className="export-body">
        {isText ? (
          <pre className="export-text">{text}</pre>
        ) : (
          <div className={`export-preview ${options.transparent ? 'is-transparent' : ''}`}>
            <img src={preview} alt="Vista previa de la exportación" />
            <span className="export-size">
              {Math.round(width * factor)} × {Math.round(height * factor)} px
              {format === 'svg' && ` · ≈ ${Math.max(1, Math.round(new Blob([svg]).size / 1024))} KB`}
            </span>
          </div>
        )}
        <div className="export-options">
          <Choice label="Formato" value={format} options={[['svg', 'SVG'], ['png', 'PNG'], ['drawio', 'draw.io'], ['mermaid', 'Mermaid']]} onChange={setFormat} />
          {isText && (
            <p className="field-note">
              {format === 'drawio'
                ? 'Formas básicas y etiquetas, sin los iconos de Pianta, para abrirlo en draw.io.'
                : 'Diagrama de flujo de Mermaid, con los contenedores como subgrafos.'}
            </p>
          )}
          {format === 'png' && <Choice label="Escala" value={String(scale)} options={[['1', '1×'], ['2', '2×'], ['4', '4×']]} onChange={(v) => setScale(Number(v))} />}
          {!isText && <Choice label="Tema de exportación" value={options.theme} options={(Object.keys(THEMES) as ThemeId[]).map((id) => [id, THEMES[id].label])} onChange={(v) => set('theme', v)} />}
          {!isText && (
            <>
              <label className="check">
                <input type="checkbox" checked={withLegend} onChange={(e) => setWithLegend(e.target.checked)} />
                <span>Incluir leyenda</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={options.transparent} onChange={(e) => set('transparent', e.target.checked)} />
                <span>Fondo transparente</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={onlySelection} disabled={selected.length === 0} onChange={(e) => setOnlySelection(e.target.checked)} />
                <span>Solo la selección{selected.length === 0 ? ' (no hay nada seleccionado)' : ''}</span>
              </label>
            </>
          )}
          {format === 'svg' && (
            <>
              <label className="check">
                <input type="checkbox" checked={options.embed} onChange={(e) => set('embed', e.target.checked)} />
                <span>Incrustar el diagrama (editable)</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={options.animations} onChange={(e) => set('animations', e.target.checked)} />
                <span>Animaciones activas</span>
              </label>
            </>
          )}
          {format === 'svg' && options.embed && (
            <p className="field-note">El SVG lleva el diagrama dentro: si lo arrastras de vuelta a Pianta, recuperas el diagrama completo.</p>
          )}
          {message && (
            <p className="field-note" role="status">
              {message}
            </p>
          )}
        </div>
      </div>
      <footer className="dialog-footer">
        <button type="button" className="button secondary" disabled={busy} onClick={() => void run('copy')}>
          {isText ? 'Copiar texto' : 'Copiar imagen'}
        </button>
        <button type="button" className="button primary" disabled={busy} onClick={() => void run('download')}>
          Descargar {format === 'drawio' ? '.drawio' : format === 'mermaid' ? '.mmd' : format.toUpperCase()}
        </button>
      </footer>
    </>
  )
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span>{label}</span>
      <span className="segmented wide">
        {options.map(([v, text]) => (
          <button key={v} type="button" className={v === value ? 'is-active' : undefined} aria-pressed={v === value} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </span>
    </div>
  )
}
