import type { ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`border-[3px] border-line bg-surface p-4 shadow-hard ${className}`.trim()}>
      {children}
    </div>
  )
}
