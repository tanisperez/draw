// The few web platform globals core uses. They exist in browsers and in Node 18+,
// and are declared here so core keeps the DOM library out of its types.
declare function atob(data: string): string
declare function btoa(data: string): string

declare interface ReadableStream<R = unknown> {
  pipeThrough<T>(transform: { writable: unknown; readable: ReadableStream<T> }): ReadableStream<T>
  readonly __r?: R
}
declare class Blob {
  constructor(parts: (string | Uint8Array)[], options?: { type?: string })
  stream(): ReadableStream<Uint8Array>
}
declare class Response {
  constructor(body: ReadableStream<Uint8Array>)
  text(): Promise<string>
  arrayBuffer(): Promise<ArrayBuffer>
}
declare class DecompressionStream {
  constructor(format: 'deflate' | 'deflate-raw' | 'gzip')
  readonly writable: unknown
  readonly readable: ReadableStream<Uint8Array>
}
declare class CompressionStream {
  constructor(format: 'deflate' | 'deflate-raw' | 'gzip')
  readonly writable: unknown
  readonly readable: ReadableStream<Uint8Array>
}
