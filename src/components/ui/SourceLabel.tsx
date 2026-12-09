import { SOURCE_LABELS, type SourceType } from '@/lib/labels'

export function SourceLabel({ source }: { source: SourceType }) {
  const verified = source === 'verified_booking'
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap border-2 border-line px-2 py-0.5 font-mono text-xs font-bold ${
        verified
          ? 'bg-ink text-bg'
          : 'bg-surface text-ink'
      }`}
    >
      <span aria-hidden="true">{verified ? '✓' : '↗'}</span>
      {SOURCE_LABELS[source]}
    </span>
  )
}
