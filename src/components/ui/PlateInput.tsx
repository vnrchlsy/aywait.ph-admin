import type { InputHTMLAttributes } from 'react'

export function PlateInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      autoCapitalize="characters"
      autoComplete="off"
      spellCheck={false}
      {...props}
      className={`block min-h-14 w-full min-w-0 border-[3px] border-line bg-plate px-4 text-center font-mono text-[clamp(1.5rem,9vw,2rem)] font-bold uppercase tracking-wider text-plate-ink shadow-hard placeholder:font-bold placeholder:text-plate-ink/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink ${className}`}
    />
  )
}
