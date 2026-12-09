import type { InputHTMLAttributes } from 'react'

export function PlateInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      autoCapitalize="characters"
      autoComplete="off"
      spellCheck={false}
      {...props}
      className={`block min-h-14 w-full min-w-0 rounded-xl border-[3px] border-plate-ink bg-plate px-4 text-center text-[clamp(1.5rem,9vw,2rem)] font-black uppercase tracking-wider text-plate-ink shadow-[0_4px_0_var(--c-blue)] placeholder:font-bold placeholder:text-plate-ink/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue ${className}`}
    />
  )
}
