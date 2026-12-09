'use client'

import { useState, useTransition } from 'react'
import { safeMailto } from '@/lib/email'
import { resolveReview } from '@/app/(admin)/reviews/actions'

export function ReviewItem({
  id,
  plate,
  reportPlate,
  publicUrl,
  reasonLabel,
  message,
  contactEmail,
  createdAt,
  hasReport,
  reportSummary,
}: {
  id: string
  plate: string
  /** Set when the linked report is for a different plate than the request. */
  reportPlate: string | null
  publicUrl: string
  reasonLabel: string
  message: string
  contactEmail: string
  createdAt: string
  hasReport: boolean
  reportSummary: string | null
}) {
  const mailto = safeMailto(contactEmail)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function run(outcome: 'kept' | 'removed') {
    setError(null)
    startTransition(async () => {
      const res = await resolveReview(id, outcome, note)
      if (!res.ok) setError(res.error)
    })
  }

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">
          <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
            {plate}
          </a>
        </h2>
        <span className="text-sm text-slate-600">{reasonLabel}</span>
      </div>
      {reportPlate && (
        <p className="mt-2 rounded border border-amber-500 bg-amber-50 p-2 text-sm font-medium text-amber-900">
          Report is for {reportPlate}
        </p>
      )}
      {reportSummary && (
        <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-700">
          <span className="font-medium">Reported: </span>
          {reportSummary}
        </p>
      )}
      <p className="mt-3 whitespace-pre-wrap">{message}</p>
      <p className="mt-3 text-sm text-slate-600">
        {mailto ? (
          <a href={mailto} className="text-blue-700 underline">
            {contactEmail}
          </a>
        ) : (
          <span>
            {contactEmail} <span className="text-slate-500">(unverified address)</span>
          </span>
        )}{' '}
        · Submitted{' '}
        <time dateTime={createdAt}>{new Date(createdAt).toISOString().replace('T', ' ').slice(0, 16)} UTC</time>
      </p>

      {!hasReport && (
        <p className="mt-2 text-sm text-slate-600">
          No report is linked to this request.{' '}
          <a href={`/reports?plate=${encodeURIComponent(plate)}`} className="text-blue-700 underline">
            Find reports for {plate}
          </a>
        </p>
      )}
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
          onClick={() => run('removed')}
          className="rounded border border-red-600 px-4 py-2 text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Remove
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run('kept')}
          className="rounded bg-navy px-4 py-2 text-white hover:opacity-90 disabled:opacity-50"
        >
          Keep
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
