'use client'

import { useState, useTransition } from 'react'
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
    <section className="mt-10 border-t border-slate-200 pt-4">
      <h2 className="font-bold">Remove report</h2>
      <p className="mt-1 text-sm text-slate-600">
        Hides it from the public site. The record is kept.
      </p>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 rounded border border-red-600 px-4 py-2 text-red-700 hover:bg-red-50"
        >
          Remove…
        </button>
      ) : (
        <div className="mt-3 space-y-3">
          <label className="block text-sm">
            Removal note (optional)
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={2}
              className="mt-1 w-full rounded border border-slate-300 p-2"
            />
          </label>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={confirm}
              className="rounded bg-red-700 px-4 py-2 text-white hover:opacity-90 disabled:opacity-50"
            >
              {pending ? 'Removing…' : 'Confirm remove'}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setOpen(false)}
              className="rounded border border-slate-300 px-4 py-2 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  )
}
