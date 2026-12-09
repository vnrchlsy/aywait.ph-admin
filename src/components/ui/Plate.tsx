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
        className="inline-block whitespace-nowrap rounded-md border-2 border-plate-ink bg-plate px-1.5 py-px font-black tracking-wider text-plate-ink"
        style={{ fontSize }}
      >
        {value}
      </span>
    )
  }

  const shadow = size === 'lg' ? 'shadow-[0_6px_0_var(--c-blue)]' : 'shadow-[0_4px_0_var(--c-blue)]'
  return (
    <span
      role="img"
      aria-label={`Plate ${value}`}
      className={`inline-block max-w-full whitespace-nowrap rounded-xl border-[3px] border-plate-ink bg-plate px-4 pb-2 pt-1 text-center align-top text-plate-ink ${shadow}`}
    >
      <span aria-hidden="true" className="block text-[0.625rem] font-bold tracking-[0.3em]">
        PILIPINAS
      </span>
      <span
        aria-hidden="true"
        className="block overflow-hidden font-black leading-tight tracking-wider"
        style={{ fontSize }}
      >
        {value}
      </span>
    </span>
  )
}
