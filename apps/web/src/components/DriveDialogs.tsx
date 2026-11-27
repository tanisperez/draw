import { useEffect, useState } from 'react'
import { Dialog } from 'radix-ui'
import { useUi } from '../ui.ts'
import { useDocument } from '../document.ts'
import { accessToken } from '../drive/auth.ts'
import { listDiagrams, type DriveFile } from '../drive/api.ts'
import { openDriveFile, openWithPicker, resolveConflict } from '../drive/sync.ts'
import { pickerAvailable } from '../drive/picker.ts'
import { Icon } from './Icon.tsx'
import { icons } from './icons.ts'

const dateFormat = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Draw files in Drive, newest first, with the Google Picker for any other file. */
export function DriveFilesDialog() {
  const open = useUi((s) => s.driveOpen)
  return (
    <Dialog.Root open={open} onOpenChange={(value) => useUi.setState({ driveOpen: value })}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim" />
        <Dialog.Content className="dialog drive-dialog" aria-describedby={undefined}>
          {open && <DriveFilesBody />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function DriveFilesBody() {
  const [files, setFiles] = useState<DriveFile[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    accessToken(true)
      .then(listDiagrams)
      .then(setFiles)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [])
  const choose = (file: DriveFile) => {
    useUi.setState({ driveOpen: false })
    void openDriveFile(file).catch((e: unknown) => window.alert(`No se pudo abrir ${file.name}: ${e instanceof Error ? e.message : String(e)}`))
  }
  return (
    <>
      <header className="dialog-header">
        <Dialog.Title className="dialog-title">Abrir desde Google Drive</Dialog.Title>
        <Dialog.Close className="icon-button" aria-label="Cerrar">
          <Icon d={icons.close} />
        </Dialog.Close>
      </header>
      <div className="drive-body">
        {error && <p className="field-note share-warning">{error}</p>}
        {!files && !error && <p className="field-note">Cargando…</p>}
        {files?.length === 0 && <p className="field-note">No hay diagramas de Draw en tu Drive todavía. Draw solo ve los archivos que crea o que abres con él.</p>}
        {pickerAvailable() && (
          <button
            type="button"
            className="button secondary drive-picker"
            onClick={() => {
              useUi.setState({ driveOpen: false })
              void openWithPicker()
            }}
          >
            Buscar otro archivo en Drive…
          </button>
        )}
        <ul className="drive-list">
          {files?.map((file) => (
            <li key={file.id}>
              <button type="button" className="drive-item" onClick={() => choose(file)}>
                <Icon d={icons.file} />
                <span className="drive-name">{file.name}</span>
                <span className="drive-date">{dateFormat.format(new Date(file.modifiedTime))}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

/** "Conflicto con la versión de Drive" from the Archivo board. */
export function DriveConflictDialog() {
  const remote = useUi((s) => s.driveConflict)
  const name = useDocument((s) => s.drive?.name)
  const when = remote ? new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' }).format(new Date(remote.modifiedTime)) : ''
  return (
    <Dialog.Root open={remote !== null} onOpenChange={(value) => !value && useUi.setState({ driveConflict: null })}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-scrim" />
        <Dialog.Content className="dialog conflict-dialog" aria-describedby="conflict-text">
          <header className="dialog-header">
            <Dialog.Title className="dialog-title">Conflicto con la versión de Drive</Dialog.Title>
          </header>
          <p id="conflict-text" className="conflict-text">
            Alguien (o tú, desde otro equipo) guardó una versión más reciente de {name} en Drive a las {when}. Tu copia local tiene cambios sin subir.
          </p>
          <footer className="dialog-footer conflict-actions">
            <button type="button" className="button ghost" onClick={() => void resolveConflict('copy')}>
              Guardar la mía como copia
            </button>
            <button type="button" className="button secondary" onClick={() => void resolveConflict('drive')}>
              Usar la de Drive
            </button>
            <button type="button" className="button primary" onClick={() => void resolveConflict('mine')}>
              Mantener la mía
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
