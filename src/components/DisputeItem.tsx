'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Button, Plate } from '@/components/ui'
import { StatusChip } from '@/components/StatusChip'
import { safeMailto } from '@/lib/email'
import type { Database } from '@/lib/database.types'
import type { DisputeOutcome } from '@/lib/outcomeEmail'
import { resolveDispute, type DisputeActionResult } from '@/app/(admin)/reviews/actions'

export type DisputeView = {
  id: string
  plate: string
  publicUrl: string
  reasonLabel: string
  /** The disputer's optional supporting details (free text). */
  message: string | null
  contactEmail: string
  createdAt: string
  due: { overdue: boolean; label: string }
  hasReport: boolean
  report: {
    summary: string
    incidentDate: string
    platform: string
    status: Database['public']['Enums']['report_status']
    /** Set when the linked report is for a different plate than the dispute (older rows only). */
    otherPlate: string | null
  } | null
  hasProof: boolean
  proofUrl: string | null
}

const TEXTAREA =
  'mt-1 block min-h-11 w-full border-[3px] border-line bg-surface px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

const CONFIRM: Record<DisputeOutcome, { question: string; note: string; button: string; busy: string }> = {
  uphold: {
    question: 'Uphold this dispute? The report is archived for good and the disputer is emailed that it was removed.',
    note: 'Note (optional). Saved on the report, where the original reporter may see it. Not emailed.',
    button: 'Confirm uphold',
    busy: 'Upholding…',
  },
  reject: {
    question: 'Reject this dispute? The report goes back up and the disputer is emailed that it stays up.',
    note: 'Note (optional). Sent to the disputer in the email, and saved on the report, where the original reporter may see it.',
    button: 'Confirm reject',
    busy: 'Rejecting…',
  },
}

/** What the card says once the dispute is closed (by this click or, for "Already resolved.", earlier). */
function closedNotice(res: DisputeActionResult): string | null {
  if (!res.ok) return res.closed ? 'Already resolved.' : null
  const verb = res.outcome === 'uphold' ? 'Upheld.' : 'Rejected.'
  if (!res.reportMoved) return `${verb} Closed without changing the report. No email sent.`
  const report = res.outcome === 'uphold' ? 'The report is archived.' : 'The report is public again.'
  return `${verb} ${report} ${res.emailed ? 'Outcome email sent.' : 'Email not sent.'}`
}

const byCreatedAt = (a: DisputeView, b: DisputeView) =>
  Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id)

/**
 * The open disputes, plus any closed in this visit: a closed card stays in place showing what happened
 * (email sent or not), although the refreshed server list no longer includes it.
 */
export function DisputeList({ items }: { items: DisputeView[] }) {
  const [closed, setClosed] = useState<Record<string, { item: DisputeView; notice: string }>>({})
  const open = new Set(items.map((i) => i.id))
  const rows = [...items, ...Object.values(closed).filter((c) => !open.has(c.item.id)).map((c) => c.item)].sort(byCreatedAt)

  if (rows.length === 0) return <p className="mt-6 text-muted">No open disputes</p>
  return (
    <div className="mt-4 space-y-4">
      {rows.map((item) => (
        <DisputeItem
          key={item.id}
          item={item}
          notice={closed[item.id]?.notice ?? null}
          onClosed={(notice) => setClosed((c) => ({ ...c, [item.id]: { item, notice } }))}
        />
      ))}
    </div>
  )
}

export function DisputeItem({
  item,
  notice,
  onClosed,
}: {
  item: DisputeView
  notice: string | null
  onClosed: (notice: string) => void
}) {
  const mailto = safeMailto(item.contactEmail)
  const [confirming, setConfirming] = useState<DisputeOutcome | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const sent = useRef(false)
  const article = useRef<HTMLElement>(null)
  const question = useRef<HTMLParagraphElement>(null)
  const status = useRef<HTMLParagraphElement>(null)
  const returnTo = useRef<DisputeOutcome | null>(null)

  // Keyboard focus follows the step: the confirm question on open, the action button again on Cancel,
  // and the result line once the dispute is closed (the buttons that had focus are gone by then).
  useEffect(() => {
    if (notice) return
    if (confirming) {
      question.current?.focus()
    } else if (returnTo.current) {
      article.current?.querySelector<HTMLElement>(`[data-action="${returnTo.current}"]`)?.focus()
      returnTo.current = null
    }
  }, [confirming, notice])

  useEffect(() => {
    if (notice) status.current?.focus()
  }, [notice])

  function cancel() {
    returnTo.current = confirming
    setConfirming(null)
  }

  function confirm(outcome: DisputeOutcome) {
    if (sent.current) return // one decision per card, even on a double click
    sent.current = true
    setError(null)
    startTransition(async () => {
      const res = await resolveDispute(item.id, outcome, note)
      const closedText = closedNotice(res)
      if (closedText) {
        onClosed(closedText)
      } else {
        sent.current = false
        if (!res.ok) setError(res.error)
      }
    })
  }

  const report = item.report
  return (
    <article ref={article} aria-label={`Dispute about ${item.plate}`} className="border-[3px] border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>
          <a
            href={item.publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.plate}
            className="inline-block max-w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            <Plate value={item.plate} size="md" />
          </a>
        </h2>
        <span
          data-testid="due-badge"
          data-overdue={item.due.overdue}
          className={`border-[3px] border-line px-2 py-0.5 font-mono text-sm font-bold ${item.due.overdue ? 'bg-ink text-bg' : 'bg-surface text-ink'}`}
        >
          {item.due.overdue && <span aria-hidden="true">⚠ </span>}
          {item.due.label}
        </span>
      </div>

      <p className="mt-3 text-sm">
        <span className="font-mono text-xs font-bold uppercase text-muted">Reason </span>
        <span className="font-bold">{item.reasonLabel}</span>
      </p>

      {report ? (
        <div className="mt-3 bg-soft p-3 text-sm text-ink">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold uppercase">Disputed report</span>
            <StatusChip status={report.status} />
          </p>
          {report.otherPlate && (
            <p className="mt-2 border-[3px] border-line bg-surface p-2 font-bold">
              <span aria-hidden="true">⚠ </span>
              Report is for {report.otherPlate}
            </p>
          )}
          <p className="mt-2 whitespace-pre-wrap">{report.summary || <span className="text-muted">No summary written.</span>}</p>
          <p className="mt-1 text-muted">
            Incident <time dateTime={report.incidentDate}>{report.incidentDate}</time> · {report.platform}
          </p>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">
          {item.hasReport ? 'The disputed report could not be loaded.' : 'No report is linked to this dispute (older request).'}{' '}
          <a href={`/reports?plate=${encodeURIComponent(item.plate)}`} className="inline-flex min-h-11 items-center text-ink underline">
            Find reports for {item.plate}
          </a>
        </p>
      )}

      {item.message && (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm">
          <span className="font-mono text-xs font-bold uppercase text-muted">Supporting details </span>
          {item.message}
        </p>
      )}

      <div className="mt-3 text-sm">
        {item.proofUrl ? (
          <a
            href={item.proofUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            {/* Short-lived signed URL from a private bucket; next/image would proxy and cache it. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.proofUrl} alt="Proof image" className="max-h-40 max-w-full border-[3px] border-line" />
            <span className="sr-only"> (opens full size)</span>
          </a>
        ) : (
          <span className="text-muted">{item.hasProof ? 'Proof image unavailable' : 'No proof image'}</span>
        )}
      </div>

      <p className="mt-3 text-sm text-muted">
        {mailto ? (
          <a href={mailto} className="text-ink underline">
            {item.contactEmail}
          </a>
        ) : (
          <span>
            {item.contactEmail} <span className="text-muted">(unverified address)</span>
          </span>
        )}{' '}
        · Submitted{' '}
        <time dateTime={item.createdAt}>{new Date(item.createdAt).toISOString().replace('T', ' ').slice(0, 16)} UTC</time>
      </p>

      {!notice && !confirming && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="ghost" data-action="uphold" onClick={() => setConfirming('uphold')}>
            Uphold dispute
          </Button>
          <Button variant="ghost" data-action="reject" onClick={() => setConfirming('reject')}>
            Reject dispute
          </Button>
        </div>
      )}

      {!notice && confirming && (
        <div className="mt-4 space-y-3 border-t-[3px] border-line pt-3">
          <p ref={question} tabIndex={-1} className={`font-bold ${FOCUS}`}>
            {CONFIRM[confirming].question}
          </p>
          <label className="block text-sm">
            {CONFIRM[confirming].note}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className={TEXTAREA} />
          </label>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" disabled={pending} onClick={() => confirm(confirming)}>
              {pending ? CONFIRM[confirming].busy : CONFIRM[confirming].button}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={cancel}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <p
        ref={status}
        role="status"
        tabIndex={notice ? -1 : undefined}
        className={notice ? `mt-4 border-[3px] border-line p-2 text-sm font-bold text-ink ${FOCUS}` : 'sr-only'}
      >
        {notice}
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm font-bold text-ink">
          {error}
        </p>
      )}
    </article>
  )
}
