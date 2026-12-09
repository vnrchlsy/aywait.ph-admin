'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui'
import { removeReport } from '../actions'

export function RemoveReport({ id }: { id: string }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function confirm() {
    setError(null)
    startTransition(async () => {
      const res = await removeReport(id, note)
      if (!res.ok) setError(res.error)
    })
  }

  return (
    <section className="mt-10 border-t border-line pt-4">
      <h2 className="font-black">Remove report</h2>
      <p className="mt-1 text-sm text-muted">
        Hides it from the public site. The record is kept.
      </p>
      {!open ? (
        <Button variant="danger-quiet" className="mt-3" onClick={() => setOpen(true)}>
          Remove…
        </Button>
      ) : (
        <div className="mt-3 space-y-3">
          <label className="block text-sm">
            Removal note (optional)
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={2}
              className="mt-1 block min-h-11 w-full rounded-xl border-[1.5px] border-line bg-surface px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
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
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </section>
  )
}
