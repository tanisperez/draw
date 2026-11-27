/** Stroke icon in a 24x24 box. Paths live in `icons.ts`. */
export function Icon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg className="icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
      <path d={d} />
    </svg>
  )
}
