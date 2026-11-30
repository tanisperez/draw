import { useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { ContextMenu } from 'radix-ui'
import { useReactFlow } from '@xyflow/react'
import type { Route } from '@draw/core'
import { useEditor } from '../store.ts'
import { useUi } from '../ui.ts'
import { Icon } from '../components/Icon.tsx'
import { icons } from '../components/icons.ts'
import { edgeIndex } from './toFlow.ts'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = isMac ? '⌘' : 'Ctrl'
const SHIFT = isMac ? '⇧' : 'Mayús'
const ALT = isMac ? '⌥' : 'Alt'

/**
 * Radix opens the menu beside the pointer and can only flip it to the other side.
 * On a phone neither side may fit, so every time Radix places it, it slides back
 * inside the screen.
 */
function keepInView(element: HTMLDivElement | null) {
  if (!element) return
  const fit = () => {
    element.style.translate = ''
    const box = element.getBoundingClientRect()
    const margin = 8
    const dx = box.right > innerWidth - margin ? innerWidth - margin - box.right : box.left < margin ? margin - box.left : 0
    if (dx) element.style.translate = `${dx}px 0`
  }
  fit()
  // Radix moves its wrapper with an inline transform as it measures and flips.
  const observer = new MutationObserver(fit)
  if (element.parentElement) observer.observe(element.parentElement, { attributes: true, attributeFilter: ['style'] })
  return () => observer.disconnect()
}

type Target = { kind: 'node' } | { kind: 'edge'; index: number } | { kind: 'pane'; at: { x: number; y: number } }

const routes: { value: Route; label: string }[] = [
  { value: 'straight', label: 'Recta' },
  { value: 'orthogonal', label: 'Ortogonal' },
  { value: 'curve', label: 'Curva' },
]

/**
 * The canvas context menu from the "Menu-contextual" board: right click, or a long
 * press on touch screens. What it offers depends on what is under the pointer; a
 * node or edge outside the selection becomes the selection first.
 */
export function CanvasContextMenu({ children, disabled }: { children: ReactNode; disabled: boolean }) {
  const [target, setTarget] = useState<Target>({ kind: 'pane', at: { x: 0, y: 0 } })
  const { screenToFlowPosition } = useReactFlow()

  const locate = (event: MouseEvent | PointerEvent) => {
    const element = event.target instanceof Element ? event.target : null
    const editor = useEditor.getState()
    const nodeId = element?.closest('.react-flow__node')?.getAttribute('data-id')
    const edgeId = element?.closest('.react-flow__edge')?.getAttribute('data-id')
    if (nodeId) {
      if (!editor.selection.nodes.includes(nodeId)) editor.select({ nodes: [nodeId], edges: [] })
      setTarget({ kind: 'node' })
    } else if (edgeId) {
      const index = edgeIndex(edgeId)
      if (!editor.selection.edges.includes(index)) editor.select({ nodes: [], edges: [index] })
      setTarget({ kind: 'edge', index })
    } else {
      setTarget({ kind: 'pane', at: screenToFlowPosition({ x: event.clientX, y: event.clientY }) })
    }
  }

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        asChild
        disabled={disabled}
        onContextMenu={locate}
        // A long press opens the menu without a contextmenu event, so touch records the target on press.
        onPointerDown={(event) => event.pointerType !== 'mouse' && locate(event)}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content ref={keepInView} className="menu context-menu" collisionPadding={8}>
          {target.kind === 'node' && <NodeItems />}
          {target.kind === 'edge' && <EdgeItems index={target.index} />}
          {target.kind === 'pane' && <PaneItems at={target.at} />}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

function NodeItems() {
  const locked = useEditor((s) => s.issues.length > 0)
  const editor = useEditor.getState()
  const copy = () => {
    const text = editor.copySelection()
    if (text) void navigator.clipboard?.writeText(text)
  }
  return (
    <>
      <ContextMenu.Label className="menu-label">Orden</ContextMenu.Label>
      <Item icon={icons.toFront} label="Traer al frente" keys={[SHIFT, MOD, ']']} disabled={locked} onSelect={() => editor.arrange('front')} />
      <Item icon={icons.arrowUp} label="Traer adelante" keys={[MOD, ']']} disabled={locked} onSelect={() => editor.arrange('forward')} />
      <Item icon={icons.arrowDown} label="Enviar atrás" keys={[MOD, '[']} disabled={locked} onSelect={() => editor.arrange('backward')} />
      <Item icon={icons.toBack} label="Enviar al fondo" keys={[SHIFT, MOD, '[']} disabled={locked} onSelect={() => editor.arrange('back')} />
      <ContextMenu.Separator className="menu-separator" />
      <Item label="Duplicar" keys={[MOD, 'D']} disabled={locked} onSelect={() => editor.duplicate()} />
      <Item label="Copiar" keys={[MOD, 'C']} onSelect={copy} />
      <Item label="Añadir paso de presentación" disabled={locked} onSelect={() => editor.addStep()} />
      <ContextMenu.Separator className="menu-separator" />
      <Item label="Eliminar" keys={['Supr']} danger disabled={locked} onSelect={() => editor.deleteSelection()} />
    </>
  )
}

function EdgeItems({ index }: { index: number }) {
  const locked = useEditor((s) => s.issues.length > 0)
  const edge = useEditor((s) => s.diagram.edges[index])
  if (!edge) return null
  const editor = useEditor.getState()
  return (
    <>
      <Item label="Invertir sentido" disabled={locked} onSelect={() => editor.updateEdge(index, { from: edge.to, to: edge.from })} />
      <ContextMenu.Sub>
        <ContextMenu.SubTrigger className="menu-item" disabled={locked}>
          <span>Ruta</span>
          <Icon d={icons.chevronRight} size={14} />
        </ContextMenu.SubTrigger>
        <ContextMenu.Portal>
          <ContextMenu.SubContent className="menu context-menu context-submenu" sideOffset={4} collisionPadding={8}>
            {/* Orthogonal is the default, so choosing it removes the key from the YAML. */}
            <ContextMenu.RadioGroup
              value={edge.route ?? 'orthogonal'}
              onValueChange={(value) => editor.updateEdge(index, { route: value === 'orthogonal' ? undefined : (value as Route) })}
            >
              {routes.map((r) => (
                <ContextMenu.RadioItem key={r.value} value={r.value} className="menu-item menu-radio">
                  <span className="menu-item-label">
                    <span className="menu-check">
                      <ContextMenu.ItemIndicator>
                        <Icon d={icons.check} size={14} />
                      </ContextMenu.ItemIndicator>
                    </span>
                    {r.label}
                  </span>
                </ContextMenu.RadioItem>
              ))}
            </ContextMenu.RadioGroup>
          </ContextMenu.SubContent>
        </ContextMenu.Portal>
      </ContextMenu.Sub>
      <ContextMenu.Separator className="menu-separator" />
      <Item label="Eliminar" keys={['Supr']} danger disabled={locked} onSelect={() => editor.remove([], [index])} />
    </>
  )
}

function PaneItems({ at }: { at: { x: number; y: number } }) {
  const locked = useEditor((s) => s.issues.length > 0)
  const editor = useEditor.getState()
  // Reading the clipboard can ask for permission; a refusal leaves the diagram as it was.
  const paste = () => void navigator.clipboard?.readText().then((text) => editor.paste(text), () => undefined)
  return (
    <>
      <Item label="Pegar" keys={[MOD, 'V']} disabled={locked} onSelect={paste} />
      <Item label="Añadir componente aquí…" disabled={locked} onSelect={() => useUi.setState({ paletteOpen: true, paletteAddAt: at })} />
      <Item label="Seleccionar todo" keys={[MOD, 'A']} onSelect={() => editor.selectAll()} />
      <ContextMenu.Separator className="menu-separator" />
      <Item label="Autolayout" keys={[ALT, 'L']} disabled={locked} onSelect={() => void editor.autolayout()} />
      <Item label="Ajustar a la vista" onSelect={() => editor.requestFit()} />
    </>
  )
}

function Item({ icon, label, keys, danger, disabled, onSelect }: { icon?: string; label: string; keys?: string[]; danger?: boolean; disabled?: boolean; onSelect: () => void }) {
  return (
    <ContextMenu.Item className={danger ? 'menu-item is-danger' : 'menu-item'} disabled={disabled} onSelect={onSelect}>
      <span className="menu-item-label">
        {icon && <Icon d={icon} size={16} />}
        {label}
      </span>
      {keys && (
        <span className="keys">
          {keys.map((k) => (
            <kbd key={k}>{k}</kbd>
          ))}
        </span>
      )}
    </ContextMenu.Item>
  )
}
