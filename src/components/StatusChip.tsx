import type { Database } from '@/lib/database.types'

type Status = Database['public']['Enums']['report_status']

const STYLES: Record<Status, string> = {
  pending: 'bg-amber-100 text-amber-900',
  published: 'bg-green-100 text-green-800',
  rejected: 'bg-slate-200 text-slate-700',
  removed: 'bg-red-100 text-red-800',
}

export function StatusChip({ status }: { status: Status }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>{status}</span>
}
