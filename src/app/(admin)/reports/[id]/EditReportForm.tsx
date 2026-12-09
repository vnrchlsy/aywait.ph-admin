'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui'
import { updateReport } from '../actions'
import { CATEGORY_LABELS, PLATFORM_LABELS } from '@/lib/labels'
import { SOURCE_SITES, SOURCE_SITE_LABELS, manilaToday } from '@/lib/schemas'
import type { Database } from '@/lib/database.types'

type Report = Database['public']['Tables']['reports']['Row']

const input =
  'mt-1 block min-h-11 w-full rounded-xl border-[1.5px] border-line bg-surface px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue'

export function EditReportForm({ report }: { report: Report }) {
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()
  const isPost = report.source_type === 'public_post'

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const res = await updateReport(report.id, formData)
      if (res.ok) setSaved(true)
      else setError({ message: res.error, field: res.field })
    })
  }

  const invalid = (field: string) => error?.field === field

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      {isPost && (
        <>
          <label className="block text-sm">
            Source site
            <select name="sourceSite" defaultValue={report.source_site ?? 'other'} aria-invalid={invalid('sourceSite')} className={input}>
              {SOURCE_SITES.map((s) => (
                <option key={s} value={s}>
                  {SOURCE_SITE_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Post link
            <input name="sourceUrl" type="text" inputMode="url" maxLength={500} defaultValue={report.source_url ?? ''} aria-invalid={invalid('sourceUrl')} className={input} />
          </label>
        </>
      )}
      <label className="block text-sm">
        Plate
        <input name="plate" type="text" maxLength={12} autoComplete="off" defaultValue={report.plate_display} aria-invalid={invalid('plate')} className={input} />
      </label>
      <label className="block text-sm">
        App
        <select name="platform" defaultValue={report.platform} aria-invalid={invalid('platform')} className={input}>
          {Object.entries(PLATFORM_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-4">
        <label className="block min-w-40 flex-1 text-sm">
          Date
          <input name="incidentDate" type="date" min="2020-01-01" max={manilaToday()} defaultValue={report.incident_date} aria-invalid={invalid('incidentDate')} className={input} />
        </label>
        <label className="block min-w-40 flex-1 text-sm">
          Time (optional)
          <input name="incidentTime" type="time" defaultValue={report.incident_time?.slice(0, 5) ?? ''} aria-invalid={invalid('incidentTime')} className={input} />
        </label>
      </div>
      <label className="block text-sm">
        Area (optional)
        <input name="area" type="text" maxLength={80} defaultValue={report.area ?? ''} aria-invalid={invalid('area')} className={input} />
      </label>
      <fieldset className="text-sm">
        <legend className="font-bold">Categories</legend>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-2">
              <input className="size-5 accent-blue" type="checkbox" name="categories" value={value} defaultChecked={report.categories.includes(value as Report['categories'][number])} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm">
        Summary
        <textarea name="summary" rows={4} maxLength={500} defaultValue={report.summary} aria-invalid={invalid('summary')} className={input} />
      </label>

      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error.message}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm font-bold text-ink">
          Saved.
        </p>
      )}
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  )
}
