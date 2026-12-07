import { useEditor } from '../store.ts'
import { setPanelOpen, useUi } from '../ui.ts'
import { CommentsPanel } from './CommentsPanel.tsx'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'
import { DropdownMenu } from 'radix-ui'
import {
  THEMES,
  TONES,
  categoryName,
  componentInfo,
  cssPaint,
  edgeMarkers,
  edgeStroke,
  headPreview,
  isContainer,
  nodeSize,
  type DiagramEdge,
  type DiagramNode,
  type EdgeDash,
  type EdgeEnd,
  type EdgeKind,
  type ThemeId,
  type ThemeName,
} from '@draw/core'

const kinds: { value: EdgeKind; label: string }[] = [
  { value: 'sync', label: 'Síncrona' },
  { value: 'data', label: 'Datos' },
  { value: 'event', label: 'Evento' },
  { value: 'security', label: 'Seguridad' },
  { value: 'observability', label: 'Observabilidad' },
  { value: 'network', label: 'Red' },
  { value: 'neutral', label: 'Neutra' },
]
const dashes = [
  { value: 'solid', label: 'Continuo' },
  { value: 'dashed', label: 'Discontinuo' },
  { value: 'dotted', label: 'Punteado' },
] as const
/** Widths the − and + buttons step through; 1.25 and 3.5 are the older thin and thick. */
const widths = [1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 12]
const headSizes = [
  { value: 'small', label: 'Pequeña' },
  { value: 'auto', label: 'Auto' },
  { value: 'large', label: 'Grande' },
] as const
const animations = [
  { value: 'none', label: 'Ninguna' },
  { value: 'flow', label: 'Flujo' },
  { value: 'packets', label: 'Paquetes' },
  { value: 'pulse', label: 'Pulso' },
] as const
const ends: { value: EdgeEnd; label: string }[] = [
  { value: 'filled', label: 'Relleno' },
  { value: 'open', label: 'Abierta' },
  { value: 'block', label: 'Bloque' },
  { value: 'dot', label: 'Punto' },
  { value: 'circle', label: 'Círculo' },
  { value: 'diamond', label: 'Rombo' },
  { value: 'diamond-open', label: 'Rombo vacío' },
  { value: 'one', label: 'Uno' },
  { value: 'many', label: 'Muchos' },
  { value: 'none', label: 'Ninguna' },
]
const borders = [
  { value: 'solid', label: 'Continuo' },
  { value: 'dashed', label: 'Discontinuo' },
] as const
const routes = [
  { value: 'straight', label: 'Recta' },
  { value: 'orthogonal', label: 'Ortogonal' },
  { value: 'curve', label: 'Curva' },
] as const

/** Side panel on wide screens; with `inSheet`, the content of the phone bottom sheet. */
export function Inspector({ inSheet = false }: { inSheet?: boolean }) {
  const selection = useEditor((s) => s.selection)
  const diagram = useEditor((s) => s.diagram)
  // Editing is paused while the YAML has errors, so the text being typed is never overwritten.
  const locked = useEditor((s) => s.issues.length > 0)
  const count = selection.nodes.length + selection.edges.length
  const tab = useUi((s) => s.inspectorTab)
  const openThreads = useEditor((s) => s.diagram.comments?.filter((c) => !c.resolved).length ?? 0)
  const node = selection.nodes.length === 1 && count === 1 ? diagram.nodes.find((n) => n.id === selection.nodes[0]) : undefined
  const edgeIndex = selection.edges.length === 1 && count === 1 ? selection.edges[0] : undefined
  const edge = edgeIndex === undefined ? undefined : diagram.edges[edgeIndex]

  const open = useUi((s) => s.inspectorOpen)
  if (!open && !inSheet) return <FoldedInspector openThreads={openThreads} />

  return (
    <aside className={inSheet ? 'inspector-sheet' : 'panel inspector'} aria-label="Propiedades">
      <div className="tabs" role="tablist">
        <button type="button" className={tab === 'properties' ? 'tab is-active' : 'tab'} role="tab" aria-selected={tab === 'properties'} onClick={() => useUi.setState({ inspectorTab: 'properties' })}>
          Propiedades
        </button>
        <button type="button" className={tab === 'comments' ? 'tab is-active' : 'tab'} role="tab" aria-selected={tab === 'comments'} onClick={() => useUi.setState({ inspectorTab: 'comments' })}>
          Comentarios
          {openThreads > 0 && <span className="tab-count">{openThreads}</span>}
        </button>
        {inSheet ? (
          <button type="button" className="icon-button panel-fold" aria-label="Cerrar" onClick={() => useUi.setState({ sheet: null })}>
            <Icon d={icons.close} />
          </button>
        ) : (
          <button type="button" className="icon-button panel-fold" aria-label="Plegar el panel de propiedades" title="Plegar (Alt+2)" onClick={() => setPanelOpen('inspector', false)}>
            <Icon d={icons.foldRight} />
          </button>
        )}
      </div>
      {tab === 'comments' ? (
        <fieldset className="inspector-fields" disabled={locked}>
          <CommentsPanel />
        </fieldset>
      ) : (
        <fieldset className="inspector-fields" disabled={locked}>
          {node && <NodeFields node={node} />}
          {node && inSheet && (
            <div className="sheet-actions">
              <button type="button" className="button secondary" onClick={() => useEditor.getState().duplicate()}>
                Duplicar
              </button>
              <button type="button" className="button secondary danger-text" onClick={() => useEditor.getState().deleteSelection()}>
                Eliminar
              </button>
            </div>
          )}
          {edge && edgeIndex !== undefined && <EdgeFields edge={edge} index={edgeIndex} />}
          {count === 0 && <DiagramFields />}
          {count > 1 && (
            <div className="inspector-body">
              <p className="field-note">{count} elementos seleccionados.</p>
              <button type="button" className="button secondary" onClick={() => useEditor.getState().deleteSelection()}>
                Eliminar selección
              </button>
              <AddStepButton />
            </div>
          )}
        </fieldset>
      )}
      {locked && <p className="inspector-locked">Corrige el código para seguir editando.</p>}
    </aside>
  )
}

const legendPositions = [
  { value: 'none', label: 'Sin leyenda' },
  { value: 'bottom-left', label: 'Abajo izq.' },
  { value: 'top-right', label: 'Arriba der.' },
] as const

/** Properties of the whole diagram, shown when nothing is selected. */
function DiagramFields() {
  const diagram = useEditor((s) => s.diagram)
  return (
    <div className="inspector-body">
      <div className="inspector-head">
        <strong>Diagrama</strong>
        <code>
          {diagram.nodes.length} nodos · {diagram.edges.length} conexiones
        </code>
      </div>
      <TextField label="Nombre" value={diagram.title} onChange={(title) => useEditor.getState().setTitle(title)} />
      <label className="field">
        <span>Tema del diagrama</span>
        <select value={diagram.theme ?? 'auto'} onChange={(e) => useEditor.getState().setTheme(e.target.value === 'auto' ? undefined : (e.target.value as ThemeName))}>
          <option value="auto">Automático (el de la app)</option>
          {(Object.keys(THEMES) as ThemeId[]).map((id) => (
            <option key={id} value={id}>
              {THEMES[id].label}
            </option>
          ))}
          <option value="neon">Neón (el de la app, con brillo en todo)</option>
        </select>
      </label>
      <Segmented
        label="Leyenda automática"
        options={legendPositions}
        value={diagram.legend ?? 'none'}
        onChange={(legend) => useEditor.getState().setLegend(legend === 'none' ? undefined : legend)}
      />
      <StepsFields />
      <p className="field-note">Selecciona un elemento del lienzo para ver sus propiedades.</p>
    </div>
  )
}

/** The inspector folded to a strip on the right: one button per tab, which unfolds it there. */
function FoldedInspector({ openThreads }: { openThreads: number }) {
  const show = (tab: 'properties' | 'comments') => {
    useUi.setState({ inspectorTab: tab })
    setPanelOpen('inspector', true)
  }
  return (
    <aside className="panel inspector is-folded" aria-label="Propiedades (plegado)">
      <button type="button" className="tool" aria-label="Desplegar el panel de propiedades" title="Desplegar (Alt+2)" onClick={() => setPanelOpen('inspector', true)}>
        <Icon d={icons.foldLeft} size={18} />
      </button>
      <button type="button" className="tool" aria-label="Propiedades" title="Propiedades" onClick={() => show('properties')}>
        <Icon d={icons.sliders} size={18} />
      </button>
      <button type="button" className="tool folded-comments" aria-label={`Comentarios${openThreads ? ` (${openThreads} abiertos)` : ''}`} title="Comentarios" onClick={() => show('comments')}>
        <Icon d={icons.comment} size={18} />
        {openThreads > 0 && <span className="tab-count">{openThreads}</span>}
      </button>
    </aside>
  )
}

const NO_STEPS: never[] = []

/** Presentation steps: caption, focus and order. */
function StepsFields() {
  const steps = useEditor((s) => s.diagram.steps) ?? NO_STEPS
  const editor = useEditor.getState
  return (
    <section className="steps">
      <h3 className="section-title">Pasos de la presentación</h3>
      {steps.length === 0 && <p className="field-note">Selecciona elementos y usa «Añadir paso con la selección». Al presentar, cada paso enfoca sus elementos y atenúa el resto.</p>}
      <ol className="steps-list">
        {steps.map((step, i) => (
          <li key={i} className="step">
            <span className="step-number">{i + 1}</span>
            <div className="step-fields">
              <input aria-label={`Título del paso ${i + 1}`} value={step.title} onChange={(e) => editor().updateStep(i, { title: e.target.value })} />
              <textarea
                aria-label={`Texto del paso ${i + 1}`}
                rows={2}
                placeholder="Texto que acompaña al paso"
                value={step.text ?? ''}
                onChange={(e) => editor().updateStep(i, { text: e.target.value || undefined })}
              />
              <span className="step-meta">
                {step.focus.length} {step.focus.length === 1 ? 'elemento' : 'elementos'} con foco
                <button type="button" className="link-button" onClick={() => editor().select({ nodes: step.focus, edges: [] })}>
                  seleccionar
                </button>
                <button type="button" className="link-button" onClick={() => useUi.setState({ presenting: i })}>
                  presentar desde aquí
                </button>
              </span>
            </div>
            <span className="step-actions">
              <button type="button" className="icon-button" aria-label="Subir paso" disabled={i === 0} onClick={() => editor().moveStep(i, -1)}>
                <Icon d={icons.arrowUp} size={14} />
              </button>
              <button type="button" className="icon-button" aria-label="Bajar paso" disabled={i === steps.length - 1} onClick={() => editor().moveStep(i, 1)}>
                <Icon d={icons.arrowDown} size={14} />
              </button>
              <button type="button" className="icon-button" aria-label="Quitar paso" onClick={() => editor().removeStep(i)}>
                <Icon d={icons.trash} size={14} />
              </button>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function AddStepButton() {
  return (
    <button type="button" className="button secondary" onClick={() => useEditor.getState().addStep()}>
      Añadir paso con la selección
    </button>
  )
}

function NodeFields({ node }: { node: DiagramNode }) {
  const update = (patch: Partial<DiagramNode>, key: string) => useEditor.getState().updateNode(node.id, patch, `${node.id}:${key}`)
  const size = nodeSize(node)
  const info = componentInfo(node.type)
  const scheme = info.category === 'scheme'
  const hasTab = info.container === 'panel' || info.scheme === 'card'
  const theme = useEditor((s) => s.diagram.theme)
  const themeGlows = theme === 'neon'
  const glows = node.glow ?? themeGlows
  return (
    <div className="inspector-body">
      <div className="inspector-head">
        <strong>{node.label ?? node.id}</strong>
        <code>{node.type}</code>
      </div>
      <TextField label="Etiqueta" value={node.label} onChange={(label) => update({ label }, 'label')} />
      <TextField label={scheme ? 'Detalle' : 'Subtítulo'} value={node.sub} onChange={(sub) => update({ sub }, 'sub')} />
      {hasTab && <TextField label="Pestaña" value={node.tab} onChange={(tab) => update({ tab }, 'tab')} />}
      {scheme && (
        <>
          <div className="field" role="radiogroup" aria-label="Color">
            <span>Color</span>
            <span className="tone-swatches">
              {TONES.map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  role="radio"
                  className={`tone-swatch tone-${tone.id}`}
                  aria-checked={(node.color ?? 'indigo') === tone.id}
                  aria-label={tone.label}
                  title={tone.label}
                  onClick={() => update({ color: tone.id === 'indigo' ? undefined : tone.id }, 'color')}
                />
              ))}
            </span>
          </div>
          <Segmented label="Borde" options={borders} value={node.border ?? 'solid'} onChange={(border) => update({ border: border === 'solid' ? undefined : border }, 'border')} />
        </>
      )}
      <label className="check">
        <input type="checkbox" checked={glows} onChange={(e) => update({ glow: e.target.checked === themeGlows ? undefined : e.target.checked }, 'glow')} />
        <span>Brillo</span>
      </label>
      <h3 className="section-title">Posición y tamaño</h3>
      <div className="field-row">
        <NumberField label="X" value={node.x ?? 0} onChange={(x) => update({ x }, 'x')} />
        <NumberField label="Y" value={node.y ?? 0} onChange={(y) => update({ y }, 'y')} />
      </div>
      <div className="field-row">
        <NumberField label="Ancho" value={size.w} min={16} onChange={(w) => update({ w }, 'w')} />
        <NumberField label="Alto" value={size.h} min={16} onChange={(h) => update({ h }, 'h')} />
      </div>
      {node.in && (
        <p className="field-note">
          Dentro de <code>{node.in}</code>
        </p>
      )}
      {isContainer(node.type) && (
        <label className="check">
          <input type="checkbox" checked={node.collapsed ?? false} onChange={(e) => update({ collapsed: e.target.checked || undefined }, 'collapsed')} />
          <span>Plegado (muestra un resumen)</span>
        </label>
      )}
      <TextField label="Capa" value={node.layer} onChange={(layer) => update({ layer }, 'layer')} />
      <TextField label="Enlace" value={node.link} placeholder="https://" onChange={(link) => update({ link }, 'link')} />
      <p className="field-note">{categoryName(componentInfo(node.type).category)}</p>
      <AddStepButton />
    </div>
  )
}

function EdgeFields({ edge, index }: { edge: DiagramEdge; index: number }) {
  const diagram = useEditor((s) => s.diagram)
  const update = (patch: Partial<DiagramEdge>, key: string) => useEditor.getState().updateEdge(index, patch, `edge:${index}:${key}`)
  const name = (id: string) => diagram.nodes.find((n) => n.id === id)?.label ?? id
  const heads = edgeMarkers(edge)
  const { width, dash } = edgeStroke(edge)
  // Editing the stroke writes width and dash apart and drops the older combined `style`; defaults stay out of the YAML.
  const setStroke = (next: { width?: number; dash?: EdgeDash }, key: string) => {
    const w = next.width ?? width
    const d = next.dash ?? dash
    update({ style: undefined, width: w === 2 ? undefined : w, dash: d === 'solid' ? undefined : d }, key)
  }
  const wider = widths.find((w) => w > width)
  const thinner = [...widths].reverse().find((w) => w < width)
  const themeGlows = diagram.theme === 'neon'
  const glows = edge.glow ?? themeGlows
  return (
    <div className="inspector-body">
      <div className="inspector-head">
        <strong>Conexión</strong>
        <code>
          {name(edge.from)} {heads.start !== 'none' ? '↔' : '→'} {name(edge.to)}
        </code>
      </div>
      <label className="field">
        <span>Significado</span>
        <span className={`select-with-dot kind-${edge.kind ?? 'neutral'}`}>
          <select value={edge.kind ?? 'neutral'} onChange={(e) => update({ kind: e.target.value as EdgeKind }, 'kind')}>
            {kinds.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </span>
      </label>
      <Segmented label="Trazo" options={dashes} value={dash} onChange={(d) => setStroke({ dash: d }, 'dash')} />
      <div className="field" role="group" aria-label="Grosor">
        <span>Grosor</span>
        <span className="stepper">
          <button type="button" aria-label="Menos grosor" disabled={thinner === undefined} onClick={() => thinner !== undefined && setStroke({ width: thinner }, 'width')}>
            −
          </button>
          <output aria-live="polite">
            {String(width).replace('.', ',')}
            <small>px</small>
          </output>
          <button type="button" aria-label="Más grosor" disabled={wider === undefined} onClick={() => wider !== undefined && setStroke({ width: wider }, 'width')}>
            +
          </button>
        </span>
      </div>
      <div className="field-row">
        <HeadPicker label="Origen" value={heads.start} onChange={(start) => update({ both: undefined, start: start === 'none' ? undefined : start }, 'start')} />
        <HeadPicker
          label="Destino"
          value={heads.end}
          onChange={(end) => update({ both: undefined, start: heads.start === 'none' ? undefined : heads.start, end: end === 'filled' ? undefined : end }, 'end')}
        />
      </div>
      <Segmented label="Tamaño de cabeza" options={headSizes} value={edge.head ?? 'auto'} onChange={(head) => update({ head: head === 'auto' ? undefined : head }, 'head')} />
      <div className="field" role="radiogroup" aria-label="Color">
        <span>Color</span>
        <span className="tone-swatches">
          <button type="button" role="radio" className="tone-chip" aria-checked={edge.color === undefined} aria-label="Según su significado" onClick={() => update({ color: undefined }, 'color')}>
            Significado
          </button>
          {TONES.map((tone) => (
            <button
              key={tone.id}
              type="button"
              role="radio"
              className={`tone-swatch tone-${tone.id}`}
              aria-checked={edge.color === tone.id}
              aria-label={tone.label}
              title={tone.label}
              onClick={() => update({ color: tone.id }, 'color')}
            />
          ))}
        </span>
      </div>
      <label className="check">
        <input type="checkbox" checked={glows} onChange={(e) => update({ glow: e.target.checked === themeGlows ? undefined : e.target.checked }, 'glow')} />
        <span>Brillo</span>
      </label>
      <Segmented label="Animación" options={animations} value={edge.anim ?? 'none'} onChange={(anim) => update({ anim: anim === 'none' ? undefined : anim }, 'anim')} />
      <Segmented label="Ruta" options={routes} value={edge.route ?? 'orthogonal'} onChange={(route) => update({ route: route === 'orthogonal' ? undefined : route }, 'route')} />
      <label className="check">
        <input
          type="checkbox"
          checked={heads.start !== 'none'}
          onChange={(e) => update({ both: undefined, start: e.target.checked ? heads.end === 'none' ? 'filled' : heads.end : undefined }, 'both')}
        />
        <span>Doble sentido</span>
      </label>
      <TextField label="Etiqueta" value={edge.label} onChange={(label) => update({ label }, 'label')} />
    </div>
  )
}

const preview = (shape: EdgeEnd, color: string) => (
  <svg aria-hidden="true" width="36" height="14" viewBox="0 0 36 14" dangerouslySetInnerHTML={{ __html: headPreview(shape, color, cssPaint.raised) }} />
)

/** Head of one end: a button with its preview that opens the ten heads in a grid. */
function HeadPicker({ label, value, onChange }: { label: string; value: EdgeEnd; onChange: (value: EdgeEnd) => void }) {
  const current = ends.find((e) => e.value === value)!
  return (
    <div className="field">
      <span>{label}</span>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button type="button" className="head-trigger" aria-label={`Cabeza de ${label.toLowerCase()}: ${current.label}`}>
            {preview(value, cssPaint.fgMuted)}
            <span>{current.label}</span>
            <Icon d={icons.chevronDown} size={12} />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="menu head-menu" align="start" sideOffset={4} collisionPadding={8} aria-label={`Cabeza de ${label.toLowerCase()}`}>
            <DropdownMenu.RadioGroup value={value} onValueChange={(v) => onChange(v as EdgeEnd)}>
              {ends.map((end) => (
                <DropdownMenu.RadioItem key={end.value} value={end.value} className="head-option" aria-label={end.label} title={end.label}>
                  {preview(end.value, end.value === value ? cssPaint.accent : cssPaint.fgMuted)}
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}

function TextField({ label, value, placeholder, onChange }: { label: string; value: string | undefined; placeholder?: string; onChange: (value: string | undefined) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)} />
    </label>
  )
}

function NumberField({ label, value, min, onChange }: { label: string; value: number; min?: number; onChange: (value: number) => void }) {
  return (
    <label className="field number">
      <span>{label}</span>
      <span className="number-input">
        <input
          type="number"
          step={8}
          min={min}
          value={value}
          onChange={(e) => {
            const n = e.target.valueAsNumber
            if (Number.isFinite(n) && (min === undefined || n >= min)) onChange(n)
          }}
        />
        <small>px</small>
      </span>
    </label>
  )
}

function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span>{label}</span>
      <span className="segmented wide">
        {options.map((option) => (
          <button key={option.value} type="button" className={option.value === value ? 'is-active' : undefined} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </span>
    </div>
  )
}
