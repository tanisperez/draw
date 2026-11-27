/**
 * Google sign-in for Drive with Google Identity Services, in the browser only.
 *
 * A static site gets one-hour access tokens and no refresh token, so the token
 * lives in memory and is renewed silently (no prompt, the consent is already
 * given) shortly before it expires. When the silent renewal fails, for example
 * because the browser blocks the popup, the user is asked to connect again.
 */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

interface TokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
}
interface TokenClient {
  requestAccessToken(options?: { prompt?: '' | 'consent' | 'select_account' }): void
}
interface GoogleAccounts {
  oauth2: {
    initTokenClient(config: {
      client_id: string
      scope: string
      callback: (response: TokenResponse) => void
      error_callback?: (error: { type: string; message?: string }) => void
    }): TokenClient
    revoke(token: string, done?: () => void): void
  }
}
declare global {
  interface Window {
    google?: { accounts: GoogleAccounts }
  }
}

export const driveConfig = {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined,
  /** API key and project number, only needed by the Google Picker. */
  apiKey: import.meta.env.VITE_GOOGLE_API_KEY as string | undefined,
  appId: import.meta.env.VITE_GOOGLE_APP_ID as string | undefined,
}

export const driveAvailable = () => Boolean(driveConfig.clientId)

export function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve()
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error(`No se pudo cargar ${src}`))
    document.head.append(script)
  })
}

let client: TokenClient | undefined
let token: { value: string; expiresAt: number } | undefined
let pending: { resolve: (token: string) => void; reject: (error: Error) => void } | undefined

/** Renew this long before expiry, so a save never starts with a token about to die. */
const MARGIN_MS = 5 * 60 * 1000

async function tokenClient(): Promise<TokenClient> {
  if (client) return client
  if (!driveConfig.clientId) throw new Error('Google Drive no está configurado en esta instalación.')
  await loadScript('https://accounts.google.com/gsi/client')
  client = window.google!.accounts.oauth2.initTokenClient({
    client_id: driveConfig.clientId,
    scope: DRIVE_SCOPE,
    callback: (response) => {
      if (response.access_token) {
        token = { value: response.access_token, expiresAt: Date.now() + (response.expires_in ?? 3600) * 1000 }
        pending?.resolve(response.access_token)
      } else {
        pending?.reject(new Error(response.error ?? 'Google no devolvió un token.'))
      }
      pending = undefined
    },
    error_callback: (error) => {
      pending?.reject(new Error(error.message ?? error.type))
      pending = undefined
    },
  })
  return client
}

/**
 * Loads Google's script ahead of time. The consent popup must open within the
 * click that asks for it; loading the script then could take long enough for
 * the browser to block the popup.
 */
export function preloadDriveAuth(): void {
  if (driveConfig.clientId) void tokenClient().catch(() => undefined)
}

/**
 * A valid access token. `interactive` shows Google's consent or account picker;
 * otherwise only a silent renewal is tried.
 */
export async function accessToken(interactive: boolean): Promise<string> {
  if (token && token.expiresAt - Date.now() > MARGIN_MS) return token.value
  if (!interactive) {
    // Google's renewal opens a popup, which browsers block outside a click: background
    // work uses the token while it lasts and otherwise asks to connect again.
    if (token && token.expiresAt > Date.now()) return token.value
    throw new Error('La sesión de Google ha caducado.')
  }
  const c = await tokenClient()
  return new Promise<string>((resolve, reject) => {
    pending = { resolve, reject }
    c.requestAccessToken({ prompt: interactive ? (token ? '' : 'consent') : '' })
  })
}

/**
 * Renews the token on the user's next click when it is about to expire, so a
 * long session never loses Drive. The click lets Google's popup open; with the
 * consent already given it closes by itself.
 */
export function renewOnInteraction(): () => void {
  const onPointerDown = () => {
    if (token && token.expiresAt > Date.now() && token.expiresAt - Date.now() <= MARGIN_MS) void accessToken(true).catch(() => undefined)
  }
  window.addEventListener('pointerdown', onPointerDown, true)
  return () => window.removeEventListener('pointerdown', onPointerDown, true)
}

export function isConnected(): boolean {
  return token !== undefined && token.expiresAt > Date.now()
}

export function disconnect(): void {
  if (token) window.google?.accounts.oauth2.revoke(token.value)
  token = undefined
}
