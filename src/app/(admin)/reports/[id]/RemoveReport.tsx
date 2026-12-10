'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui'
import { removeReport } from '../actions'

/** What the moderator is told after a removal; the email line only when a dispute was closed. */
function removedMessage(res: { disputesClosed: number; emailed: number }): string {
  if (res.disputesClosed === 0) return 'Removed.'
  const email = res.emailed === res.disputesClosed ? 'Outcome email sent.' : 'Email not sent.'
  return `Removed. The open dispute was closed as upheld. ${email}`
}

/**
 * Stays mounted after the removal (the page then shows the report as archived) so the outcome line,
 * including whether the disputer was emailed, stays on screen.
 */
export function RemoveReport({ id, archived }: { id: string; archived: boolean }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function confirm() {
    setError(null)
    startTransition(async () => {
      const res = await removeReport(id, note)
      if (res.ok) setDone(removedMessage(res))
      else setError(res.error)
    })
  }

  if (done) {
    return (
      <section className="mt-10 border-t-[3px] border-line pt-4">
        <p role="status" className="text-sm font-bold text-ink">
          {done}
        </p>
      </section>
    )
  }
  if (archived) return null

  return (
    <section className="mt-10 border-t-[3px] border-line pt-4">
      <h2 className="font-black">Remove report</h2>
      <p className="mt-1 text-sm text-muted">
        Archives it and hides it from the public site. The record is kept. Any open dispute on it is closed as upheld, and the disputer is emailed that the report was removed.
      </p>
      {!open ? (
        <Button variant="danger-quiet" className="mt-3" onClick={() => setOpen(true)}>
          Remove…
        </Button>
      ) : (
        <div className="mt-3 space-y-3">
          <label className="block text-sm">
            Note (the reporter may see this)
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={2}
              className="mt-1 block min-h-11 w-full border-[3px] border-line bg-surface px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <Button variant="danger-quiet" disabled={pending} onClick={confirm}>
              {pending ? 'Removing…' : 'Confirm remove'}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-bold text-ink">
          {error}
        </p>
      )}
    </section>
  )
}
