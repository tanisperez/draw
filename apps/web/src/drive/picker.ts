import { driveConfig, loadScript } from './auth.ts'
import { DRAW_MIME } from './api.ts'

/**
 * The Google Picker, used to open files and choose folders. With the drive.file
 * permission it is also how a file not created by Draw becomes reachable: picking
 * it grants access to that one file.
 */

interface PickerDoc {
  id: string
  name: string
}
interface PickerResponse {
  action: string
  docs?: PickerDoc[]
}
/* Minimal surface of google.picker used here. */
interface PickerNamespace {
  DocsView: new (viewId?: unknown) => {
    setMimeTypes(types: string): unknown
    setIncludeFolders(value: boolean): unknown
    setSelectFolderEnabled(value: boolean): unknown
    setMode(mode: unknown): unknown
  }
  ViewId: { DOCS: unknown; FOLDERS: unknown }
  DocsViewMode: { LIST: unknown }
  Action: { PICKED: string; CANCEL: string }
  PickerBuilder: new () => PickerBuilder
}
interface PickerBuilder {
  addView(view: unknown): PickerBuilder
  setOAuthToken(token: string): PickerBuilder
  setDeveloperKey(key: string): PickerBuilder
  setAppId(id: string): PickerBuilder
  setTitle(title: string): PickerBuilder
  setLocale(locale: string): PickerBuilder
  setCallback(callback: (response: PickerResponse) => void): PickerBuilder
  build(): { setVisible(visible: boolean): void }
}
declare global {
  interface Window {
    gapi?: { load(name: string, callback: () => void): void }
  }
}

export const pickerAvailable = () => Boolean(driveConfig.apiKey && driveConfig.appId)

async function pickerNamespace(): Promise<PickerNamespace> {
  await loadScript('https://apis.google.com/js/api.js')
  await new Promise<void>((resolve) => window.gapi!.load('picker', resolve))
  return (window.google as unknown as { picker: PickerNamespace }).picker
}

/** Opens the picker; resolves with the chosen item, or null when cancelled. */
export async function pick(token: string, kind: 'file' | 'folder'): Promise<PickerDoc | null> {
  const picker = await pickerNamespace()
  let view
  if (kind === 'file') {
    view = new picker.DocsView(picker.ViewId.DOCS)
    view.setMimeTypes(`${DRAW_MIME},application/x-yaml,application/yaml,text/yaml,text/plain,application/octet-stream`)
    view.setMode(picker.DocsViewMode.LIST)
  } else {
    view = new picker.DocsView(picker.ViewId.FOLDERS)
    view.setIncludeFolders(true)
    view.setSelectFolderEnabled(true)
  }
  return new Promise((resolve) => {
    new picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setDeveloperKey(driveConfig.apiKey!)
      .setAppId(driveConfig.appId!)
      .setLocale('es')
      .setTitle(kind === 'file' ? 'Abrir desde Google Drive' : 'Guardar en una carpeta de Drive')
      .setCallback((response) => {
        if (response.action === picker.Action.PICKED) resolve(response.docs?.[0] ?? null)
        else if (response.action === picker.Action.CANCEL) resolve(null)
      })
      .build()
      .setVisible(true)
  })
}
