/**
 * Google Drive REST v3 calls the editor needs, with plain fetch. Every call
 * takes the access token, so this file holds no state and is easy to test.
 */

export const DRAW_MIME = 'application/x-draw+yaml'
const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'
const FIELDS = 'id,name,modifiedTime,version,headRevisionId,size,parents,webViewLink'

export interface DriveFile {
  id: string
  name: string
  modifiedTime: string
  /** Increases on any change in Drive, including internal ones; not used for conflicts. */
  version: string
  /** Id of the current content revision: changes only when the content does. */
  headRevisionId?: string
  size?: string
  parents?: string[]
  webViewLink?: string
}

export class DriveError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function call<T>(token: string, url: string, init: RequestInit = {}, as: 'json' | 'text' = 'json'): Promise<T> {
  const response = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })
  if (!response.ok) {
    let detail = response.statusText
    try {
      detail = ((await response.json()) as { error?: { message?: string } }).error?.message ?? detail
    } catch {
      // Not JSON: keep the status text.
    }
    throw new DriveError(detail, response.status)
  }
  return (as === 'json' ? response.json() : response.text()) as Promise<T>
}

/**
 * Body of a multipart upload: JSON metadata plus the YAML content. Exported for
 * the tests; Drive accepts multipart/related with this exact layout.
 */
export function multipartBody(metadata: object, content: string, boundary: string): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${DRAW_MIME}`,
    '',
    content,
    `--${boundary}--`,
    '',
  ].join('\r\n')
}

function upload(token: string, url: string, method: 'POST' | 'PATCH', metadata: object, content: string): Promise<DriveFile> {
  const boundary = `draw-${crypto.randomUUID()}`
  return call<DriveFile>(token, `${url}${url.includes('?') ? '&' : '?'}uploadType=multipart&fields=${FIELDS}`, {
    method,
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipartBody(metadata, content, boundary),
  })
}

export function createFile(token: string, name: string, content: string, folderId?: string): Promise<DriveFile> {
  return upload(token, `${UPLOAD}/files`, 'POST', { name, mimeType: DRAW_MIME, ...(folderId ? { parents: [folderId] } : {}) }, content)
}

export function updateFile(token: string, id: string, content: string, name?: string): Promise<DriveFile> {
  return upload(token, `${UPLOAD}/files/${id}`, 'PATCH', name ? { name } : {}, content)
}

export function getMetadata(token: string, id: string): Promise<DriveFile> {
  return call<DriveFile>(token, `${API}/files/${id}?fields=${FIELDS}`)
}

export function download(token: string, id: string): Promise<string> {
  return call<string>(token, `${API}/files/${id}?alt=media`, {}, 'text')
}

/** Draw files this app can see (with drive.file: the ones it created or the user opened with it). */
export async function listDiagrams(token: string): Promise<DriveFile[]> {
  const q = encodeURIComponent(`(mimeType='${DRAW_MIME}' or name contains '.draw.yml' or name contains '.draw.yaml') and trashed=false`)
  const result = await call<{ files: DriveFile[] }>(token, `${API}/files?q=${q}&orderBy=modifiedTime desc&pageSize=50&fields=files(${FIELDS})`)
  return result.files
}

export type SaveDecision = 'upload' | 'conflict'

/**
 * Whether a save can overwrite the file: only when Drive still has the content
 * revision this copy started from. Another revision was saved elsewhere (another
 * device or person), as in the "Conflicto con la versión de Drive" board.
 * The file's `version` is not used: Drive bumps it for internal changes too,
 * which would report conflicts that are not there.
 */
export function saveDecision(baseRevision: string | null, remote: DriveFile): SaveDecision {
  if (!baseRevision || !remote.headRevisionId) return 'upload'
  return remote.headRevisionId === baseRevision ? 'upload' : 'conflict'
}
