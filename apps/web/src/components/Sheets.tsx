import { Dialog } from 'radix-ui'
import { useUi } from '../ui.ts'
import { Inspector } from './Inspector.tsx'
import { LibrarySheetBody } from './Library.tsx'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

/**
 * Bottom sheets from the "Editor-movil" board. Only the narrow-screen triggers open them,
 * so on wide screens they never show.
 */
export function Sheets() {
  const sheet = useUi((s) => s.sheet)
  return (
    <>
      <Dialog.Root open={sheet === 'library'} onOpenChange={(open) => !open && useUi.setState({ sheet: null })}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-scrim" />
          <Dialog.Content className="sheet sheet-tall" aria-describedby={undefined}>
            <span className="sheet-grabber" aria-hidden="true" />
            <header className="sheet-header">
              <Dialog.Title className="dialog-title">Añadir componente</Dialog.Title>
              <Dialog.Close className="icon-button" aria-label="Cerrar">
                <Icon d={icons.close} />
              </Dialog.Close>
            </header>
            <LibrarySheetBody />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {/* Not a dialog: the canvas above stays usable, so a tap there changes what the sheet shows. */}
      {sheet === 'inspector' && (
        <section className="sheet sheet-half" aria-label="Propiedades y comentarios">
          <span className="sheet-grabber" aria-hidden="true" />
          <Inspector inSheet />
        </section>
      )}
    </>
  )
}
