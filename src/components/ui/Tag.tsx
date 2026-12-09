import type { ReactNode } from 'react'

export function Tag({ children, selected = false }: { children: ReactNode; selected?: boolean }) {
  return (
    <span
      className={`inline-block border-2 border-line px-3 py-1 font-mono text-xs font-bold ${
        selected ? 'bg-ink text-bg' : 'bg-soft text-ink'
      }`}
    >
      {children}
    </span>
  )
}
