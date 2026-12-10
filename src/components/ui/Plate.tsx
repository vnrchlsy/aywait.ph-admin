import { plateFontScale } from '@/lib/plateFit'

type PlateSize = 'sm' | 'md' | 'lg'

const BASE_FONT: Record<PlateSize, string> = {
  sm: '0.75rem',
  md: 'clamp(1.5rem, 9vw, 2rem)',
  lg: 'clamp(1.75rem, 11vw, 2.75rem)',
}

// Spans only: Plate is used inside <h1>, <h2> and <a>, which allow phrasing content only.
export function Plate({ value, size = 'lg' }: { value: string; size?: PlateSize }) {
  const fontSize = `calc(${BASE_FONT[size]} * ${plateFontScale(value)})`

  if (size === 'sm') {
    return (
      <span
        role="img"
        aria-label={`Plate ${value}`}
        className="inline-block whitespace-nowrap border-2 border-line bg-plate px-1.5 py-px font-mono font-bold tracking-wider text-plate-ink"
        style={{ fontSize }}
      >
        {value}
      </span>
    )
  }

  return (
    <span
      role="img"
      aria-label={`Plate ${value}`}
      className="inline-block max-w-full whitespace-nowrap border-[3px] border-line bg-plate px-4 pb-2 pt-1 text-center align-top text-plate-ink shadow-hard"
    >
      <span aria-hidden="true" className="block font-mono text-[0.5rem] font-bold tracking-[0.15em]">
        REPUBLIKA NG PILIPINAS
      </span>
      <span
        aria-hidden="true"
        className="block overflow-hidden font-mono font-bold leading-tight tracking-wider"
        style={{ fontSize }}
      >
        {value}
      </span>
    </span>
  )
}
