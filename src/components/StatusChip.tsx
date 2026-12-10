import type { Database } from '@/lib/database.types'

type Status = Database['public']['Enums']['report_status']

// One neutral style on purpose: status is told apart by a small mark and the word, never by colour.
const MARKS: Record<Status, string> = {
  pending: '○',
  verified: '●',
  contested: '!',
  archived: '–',
}

export function StatusChip({ status }: { status: Status }) {
  return (
    <span data-status={status} className="inline-flex items-center gap-1 border-[3px] border-line bg-soft px-2 py-0.5 font-mono text-xs font-bold uppercase text-ink">
      <span aria-hidden="true" className="text-muted">
        {MARKS[status]}
      </span>
      {status.toUpperCase()}
    </span>
  )
}
