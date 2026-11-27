/**
 * Share links carry the diagram in the URL fragment (`#d=...`): YAML,
 * raw-deflated and base64url-encoded. The fragment never reaches a server.
 */

const PREFIX = 'd='

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4)), (c) => c.charCodeAt(0))
}

/** Fragment (without "#") that holds the source. */
export async function encodeShareFragment(source: string): Promise<string> {
  const stream = new Blob([source]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return PREFIX + toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()))
}

/** Source held by a share fragment, or undefined when the fragment is not one. */
export async function decodeShareFragment(fragment: string): Promise<string | undefined> {
  const data = fragment.replace(/^#/, '')
  if (!data.startsWith(PREFIX)) return undefined
  try {
    const stream = new Blob([fromBase64Url(data.slice(PREFIX.length))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    return await new Response(stream).text()
  } catch {
    return undefined
  }
}
