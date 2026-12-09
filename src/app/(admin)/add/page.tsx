'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui'
import { addReportFromPost } from './actions'
import { publicEnv } from '@/lib/env'
import { CATEGORY_LABELS, PLATFORM_LABELS } from '@/lib/labels'
import { SOURCE_SITES, SOURCE_SITE_LABELS, manilaToday, type PostReportInput } from '@/lib/schemas'

const input =
  'mt-1 block min-h-11 w-full rounded-xl border-[1.5px] border-line bg-surface px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue'

export default function Page() {
  const [sourceSite, setSourceSite] = useState<PostReportInput['sourceSite']>('facebook')
  const [formKey, setFormKey] = useState(0)
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const [added, setAdded] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    setError(null)
    setAdded(null)
    startTransition(async () => {
      const res = await addReportFromPost(formData)
      if (res.ok) {
        setAdded(res.plate)
        setFormKey((k) => k + 1) // remount: clears every field; source site is kept via state
      } else {
        setError({ message: res.error, field: res.field })
      }
    })
  }

  const publicUrl = (plate: string) => `${publicEnv().publicSiteUrl}/plate/${plate}`
  const invalid = (field: string) => error?.field === field

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-black">Add from post</h1>
      <p className="mt-1 text-sm text-muted">
        Goes live immediately, labeled &ldquo;From a public post&rdquo; with a link to the original.
      </p>

      {added && (
        <p role="status" className="mt-4 rounded-xl border-[1.5px] border-line bg-soft p-3 text-ink">
          Added.{' '}
          <a href={publicUrl(added)} target="_blank" rel="noopener noreferrer" className="text-blue underline">
            View plate
          </a>
        </p>
      )}

      <form key={formKey} onSubmit={onSubmit} className="mt-4 space-y-4">
        <label className="block text-sm">
          Source site
          <select
            name="sourceSite"
            value={sourceSite}
            onChange={(e) => setSourceSite(e.target.value as PostReportInput['sourceSite'])}
            aria-invalid={invalid('sourceSite')}
            className={input}
          >
            {SOURCE_SITES.map((s) => (
              <option key={s} value={s}>
                {SOURCE_SITE_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Post link
          <input name="sourceUrl" type="text" inputMode="url" maxLength={500} placeholder="https://" aria-invalid={invalid('sourceUrl')} className={input} />
        </label>
        <label className="block text-sm">
          Plate
          <input name="plate" type="text" maxLength={12} autoComplete="off" aria-invalid={invalid('plate')} className={input} />
        </label>
        <label className="block text-sm">
          App
          <select name="platform" defaultValue="" aria-invalid={invalid('platform')} className={input}>
            <option value="" disabled>
              Choose…
            </option>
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
            <input name="incidentDate" type="date" min="2020-01-01" max={manilaToday()} aria-invalid={invalid('incidentDate')} className={input} />
          </label>
          <label className="block min-w-40 flex-1 text-sm">
            Time (optional)
            <input name="incidentTime" type="time" aria-invalid={invalid('incidentTime')} className={input} />
          </label>
        </div>
        <label className="block text-sm">
          Area (optional)
          <input name="area" type="text" maxLength={80} aria-invalid={invalid('area')} className={input} />
        </label>
        <fieldset className="text-sm">
          <legend className="font-bold">Categories</legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <label key={value} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="categories" value={value} className="size-5 accent-blue" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm">
          Summary
          <textarea name="summary" rows={4} maxLength={500} aria-invalid={invalid('summary')} className={input} />
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {error.message}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Adding…' : 'Add report'}
        </Button>
      </form>
    </div>
  )
}
