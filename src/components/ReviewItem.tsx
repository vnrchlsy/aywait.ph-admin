'use client'

import { useState, useTransition } from 'react'
import { Button, Plate } from '@/components/ui'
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
    <article className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={plate}
            className="inline-block max-w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue"
          >
            <Plate value={plate} size="md" />
          </a>
        </h2>
        <span className="text-sm text-muted">{reasonLabel}</span>
      </div>
      {reportPlate && (
        <p className="mt-2 rounded-xl border-[1.5px] border-line bg-soft p-2 text-sm font-bold text-ink">
          <span aria-hidden="true">⚠ </span>
          Report is for {reportPlate}
        </p>
      )}
      {reportSummary && (
        <p className="mt-2 rounded-xl bg-soft p-2 text-sm text-ink">
          <span className="font-medium">Reported: </span>
          {reportSummary}
        </p>
      )}
      <p className="mt-3 whitespace-pre-wrap">{message}</p>
      <p className="mt-3 text-sm text-muted">
        {mailto ? (
          <a href={mailto} className="text-blue underline">
            {contactEmail}
          </a>
        ) : (
          <span>
            {contactEmail} <span className="text-muted">(unverified address)</span>
          </span>
        )}{' '}
        · Submitted{' '}
        <time dateTime={createdAt}>{new Date(createdAt).toISOString().replace('T', ' ').slice(0, 16)} UTC</time>
      </p>

      {!hasReport && (
        <p className="mt-2 text-sm text-muted">
          No report is linked to this request.{' '}
          <a href={`/reports?plate=${encodeURIComponent(plate)}`} className="text-blue underline">
            Find reports for {plate}
          </a>
        </p>
      )}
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
        <Button variant="danger-quiet" disabled={pending} onClick={() => run('removed')}>
          Remove
        </Button>
        <Button variant="primary" disabled={pending} onClick={() => run('kept')}>
          Keep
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
