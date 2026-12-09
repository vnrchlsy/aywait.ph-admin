'use client'

import { useState, useTransition } from 'react'
import { publishReport, rejectReport } from '@/app/(admin)/actions'
import { CATEGORY_LABELS, PLATFORM_LABELS, SOURCE_LABELS } from '@/lib/labels'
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
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{report.plate_display}</h2>
        <span className="text-sm text-slate-600">{PLATFORM_LABELS[report.platform]}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">{report.categories.map((c) => CATEGORY_LABELS[c]).join(', ')}</p>
      <p className="mt-1 text-sm text-slate-600">{when}</p>
      <p className="mt-3 whitespace-pre-wrap">{report.summary}</p>
      <p className="mt-3 text-sm text-slate-600">
        {SOURCE_LABELS[report.source_type]} · Submitted{' '}
        <time dateTime={report.created_at}>{new Date(report.created_at).toISOString().replace('T', ' ').slice(0, 16)} UTC</time>
      </p>
      <p className="mt-2 text-sm">
        {screenshotUrl ? (
          <a href={screenshotUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
            View screenshot
          </a>
        ) : (
          <span className="text-slate-500">Screenshot unavailable</span>
        )}
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex-1 text-sm">
          <span className="block text-slate-600">Note (optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            className="mt-1 w-full rounded border border-slate-300 p-2"
          />
        </label>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => rejectReport(report.id, note))}
          className="rounded border border-red-600 px-4 py-2 text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Reject
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => publishReport(report.id))}
          className="rounded bg-navy px-4 py-2 text-white hover:opacity-90 disabled:opacity-50"
        >
          Publish
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </article>
  )
}
