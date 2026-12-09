import { SOURCE_LABELS, type SourceType } from '@/lib/labels'

export function SourceLabel({ source }: { source: SourceType }) {
  const verified = source === 'verified_booking'
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-extrabold ${
        verified
          ? 'bg-blue text-white dark:text-plate-ink'
          : 'border-[1.5px] border-blue bg-transparent text-blue'
      }`}
    >
      <span aria-hidden="true">{verified ? '✓' : '↗'}</span>
      {SOURCE_LABELS[source]}
    </span>
  )
}
