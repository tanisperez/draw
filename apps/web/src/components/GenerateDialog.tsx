import { useMemo, useState, type DragEvent } from 'react'
import { Dialog } from 'radix-ui'
import { diagramBounds, generateFromCompose, generateFromKubernetes, generateFromTerraform, isCompose, isTerraform, mergeGenerated, type ManifestOptions } from '@draw/core'
import { layoutDiagram } from '../layout.ts'
import { useEditor } from '../store.ts'
import { useUi } from '../ui.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

/** "Generar diagrama desde código" from the Generar-vistas board. */
export function GenerateDialog() {
  const open = useUi((s) => s.generateOpen)
  return (
    <Dialog.Root open={open} onOpenChange={(value) => useUi.setState({ generateOpen: value })}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim" />
        <Dialog.Content className="dialog generate-dialog" aria-describedby={undefined}>
          {open && <GenerateBody />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type Source = 'kubernetes' | 'compose' | 'terraform'

function GenerateBody() {
  const [text, setText] = useState('')
  const [source, setSource] = useState<Source>('kubernetes')
  const [options, setOptions] = useState<ManifestOptions>({ groupByNamespace: true, hideSecrets: true, includeConfigMaps: true })
  const [arrange, setArrange] = useState(false)
  const diagram = useEditor((s) => s.diagram)

  const result = useMemo(() => {
    if (text.trim() === '') return null
    try {
      const generated = source === 'compose' ? generateFromCompose(text) : source === 'terraform' ? generateFromTerraform(text) : generateFromKubernetes(text, options)
      return { ...generated, merge: mergeGenerated(diagram, generated.diagram), error: null }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  }, [text, source, options, diagram])

  const load = async (files: FileList | File[]) => {
    const texts = await Promise.all([...files].filter((f) => /\.(ya?ml|tf)$/i.test(f.name)).map((f) => f.text()))
    const terraform = texts.length > 0 && texts.every(isTerraform)
    const joined = texts.join(terraform ? '\n' : '\n---\n')
    setText(joined)
    setSource(terraform ? 'terraform' : isCompose(joined) ? 'compose' : 'kubernetes')
  }
  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    void load(event.dataTransfer.files)
  }
  const pick = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = '.yaml,.yml,.tf'
    input.addEventListener('change', () => input.files && void load(input.files))
    input.click()
  }

  const apply = async () => {
    if (!result || !('diagram' in result) || !result.diagram) return
    // Arrange the generated part on its own and place it below the current drawing,
    // so new nodes get sensible positions and existing ones stay where they are.
    const current = useEditor.getState().diagram
    const placed = await layoutDiagram(result.diagram)
    const below = current.nodes.length > 0 ? diagramBounds(current) : { x: 0, y: 0, w: 0, h: 0 }
    const dy = current.nodes.length > 0 ? below.y + below.h + 80 : 0
    const shifted = { ...placed, nodes: placed.nodes.map((n) => (n.in === undefined ? { ...n, x: (n.x ?? 0) + below.x, y: (n.y ?? 0) + dy } : n)) }
    useEditor.getState().replaceDiagram(mergeGenerated(current, shifted).diagram)
    useUi.setState({ generateOpen: false })
    useEditor.getState().requestFit()
    if (arrange) await useEditor.getState().autolayout()
  }
  const set = <K extends keyof ManifestOptions>(key: K, value: boolean) => setOptions((o) => ({ ...o, [key]: value }))

  return (
    <>
      <header className="dialog-header">
        <Dialog.Title className="dialog-title">Generar diagrama desde código</Dialog.Title>
        <Dialog.Close className="icon-button" aria-label="Cerrar">
          <Icon d={icons.close} />
        </Dialog.Close>
      </header>
      <div className="generate-body">
        <div className="generate-input">
          <span className="segmented wide" role="group" aria-label="Origen">
            {(
              [
                ['kubernetes', 'Kubernetes'],
                ['compose', 'docker-compose'],
                ['terraform', 'Terraform'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={id === source ? 'is-active' : undefined} aria-pressed={id === source} onClick={() => setSource(id)}>
                {label}
              </button>
            ))}
          </span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            spellCheck={false}
            aria-label="Código de infraestructura"
            placeholder={
              source === 'compose'
                ? 'Pega aquí un docker-compose.yaml o suéltalo encima'
                : source === 'terraform'
                  ? 'Pega aquí tus archivos .tf (bloques resource) o suéltalos encima'
                  : 'Pega aquí tus manifiestos YAML (Deployment, Service, Route...) o suelta los archivos encima'
            }
          />
          <button type="button" className="button secondary" onClick={pick}>
            Elegir archivos…
          </button>
        </div>
        <div className="generate-options">
          {source === 'kubernetes' && (
            <>
              <label className="check">
                <input type="checkbox" checked={options.groupByNamespace} onChange={(e) => set('groupByNamespace', e.target.checked)} />
                <span>Agrupar por namespace</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={options.hideSecrets} onChange={(e) => set('hideSecrets', e.target.checked)} />
                <span>Ocultar Secrets</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={options.includeConfigMaps} onChange={(e) => set('includeConfigMaps', e.target.checked)} />
                <span>Incluir ConfigMaps</span>
              </label>
            </>
          )}
          <label className="check">
            <input type="checkbox" checked={arrange} onChange={(e) => setArrange(e.target.checked)} />
            <span>Autolayout de todo el diagrama</span>
          </label>
          {result?.error && <p className="field-note share-warning">No se pudo leer: {result.error}</p>}
          {result && 'merge' in result && result.merge && (
            <p className="field-note" role="status">
              {result.merge.report.added} recursos nuevos · {result.merge.report.updated} actualizados · {result.skipped} omitidos
            </p>
          )}
          <p className="field-note">Se puede volver a generar cuando cambien los manifiestos: lo dibujado a mano se conserva y lo generado se actualiza.</p>
        </div>
      </div>
      <footer className="dialog-footer">
        <Dialog.Close className="button secondary">Cancelar</Dialog.Close>
        <button type="button" className="button primary" disabled={!result || !('diagram' in result)} onClick={() => void apply()}>
          Añadir al diagrama
        </button>
      </footer>
    </>
  )
}
