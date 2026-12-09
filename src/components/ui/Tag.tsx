import type { ReactNode } from 'react'

export function Tag({ children, selected = false }: { children: ReactNode; selected?: boolean }) {
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
        selected ? 'bg-blue text-white dark:text-plate-ink' : 'bg-soft text-ink'
      }`}
    >
      {children}
    </span>
  )
}
