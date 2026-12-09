'use client'

import { useState, useTransition } from 'react'
import { publishReport, rejectReport } from '@/app/(admin)/actions'
import { CATEGORY_LABELS, PLATFORM_LABELS } from '@/lib/labels'
import { Button, Plate, SourceLabel } from '@/components/ui'
import type { Database } from '@/lib/database.types'

type Report = Database['public']['Tables']['reports']['Row']

export function QueueItem({ report, screenshotUrl }: { report: Report; screenshotUrl: string | null }) {
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function run(action: () => ReturnType<typeof publishReport>) {
    setError(null)
    startTransition(async () => {
      const res = await action()
      if (!res.ok) setError(res.error)
    })
  }

  const when = [report.incident_date, report.incident_time?.slice(0, 5), report.area]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>
          <Plate value={report.plate_display} size="md" />
        </h2>
        <span className="text-sm text-muted">{PLATFORM_LABELS[report.platform]}</span>
      </div>
      <p className="mt-3 text-sm text-muted">{report.categories.map((c) => CATEGORY_LABELS[c]).join(', ')}</p>
      <p className="mt-1 text-sm text-muted">{when}</p>
      <p className="mt-3 whitespace-pre-wrap">{report.summary}</p>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
        <SourceLabel source={report.source_type} />
        <span>
          Submitted{' '}
        <time dateTime={report.created_at}>{new Date(report.created_at).toISOString().replace('T', ' ').slice(0, 16)} UTC</time>
        </span>
      </p>
      <p className="mt-2 text-sm">
        {screenshotUrl ? (
          <a href={screenshotUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-blue underline">
            View screenshot
          </a>
        ) : (
          <span className="text-muted">Screenshot unavailable</span>
        )}
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex-1 text-sm">
          <span className="block text-muted">Note (optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            className="mt-1 block min-h-11 w-full rounded-xl border-[1.5px] border-line bg-surface px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
          />
        </label>
        <Button variant="danger-quiet" disabled={pending} onClick={() => run(() => rejectReport(report.id, note))}>
          Reject
        </Button>
        <Button variant="primary" disabled={pending} onClick={() => run(() => publishReport(report.id))}>
          Publish
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </article>
  )
}
