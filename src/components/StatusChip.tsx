import type { Database } from '@/lib/database.types'

type Status = Database['public']['Enums']['report_status']

// Neutral on purpose: status is told apart by a small mark and the word, never by colour.
const MARKS: Record<Status, string> = {
  pending: '○',
  published: '●',
  rejected: '✕',
  removed: '–',
}

export function StatusChip({ status }: { status: Status }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-soft px-2 py-0.5 text-xs font-bold text-ink">
      <span aria-hidden="true" className="text-muted">
        {MARKS[status]}
      </span>
      {status}
    </span>
  )
}
