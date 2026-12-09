import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { normalizePlate } from '@/lib/plate'
import { PLATFORM_LABELS } from '@/lib/labels'
import { Button, Plate, SourceLabel } from '@/components/ui'
import { StatusChip } from '@/components/StatusChip'

const PAGE_SIZE = 50

export default function ReportsPage({ searchParams }: PageProps<'/reports'>) {
  return (
    <div>
      <h1 className="text-2xl font-black">Reports</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <ReportList searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? ''
}

function href(plate: string, page: number) {
  const q = new URLSearchParams()
  if (plate) q.set('plate', plate)
  if (page > 1) q.set('page', String(page))
  const s = q.toString()
  return s ? `/reports?${s}` : '/reports'
}

async function ReportList({ searchParams }: { searchParams: PageProps<'/reports'>['searchParams'] }) {
  await requireAdmin()
  const sp = await searchParams
  const rawPlate = first(sp.plate).trim().slice(0, 12)
  const pageNum = Math.max(1, Math.min(10_000, parseInt(first(sp.page), 10) || 1))
  const plate = rawPlate ? normalizePlate(rawPlate) : null

  const search = (
    <form action="/reports" method="get" role="search" className="mt-4 flex gap-2">
      <label className="flex-1 text-sm">
        <span className="sr-only">Search by plate</span>
        <input
          name="plate"
          type="text"
          maxLength={12}
          autoComplete="off"
          placeholder="Search by plate"
          defaultValue={rawPlate}
          className="block min-h-11 w-full rounded-xl border-[1.5px] border-line bg-surface px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
        />
      </label>
      <Button type="submit" variant="primary">
        Search
      </Button>
    </form>
  )

  if (rawPlate && !plate) {
    return (
      <>
        {search}
        <p className="mt-6 text-muted">Enter a valid plate number</p>
      </>
    )
  }

  const supabase = await createServerSupabase()
  let query = supabase
    .from('reports')
    .select('id, plate_display, platform, source_type, incident_date, status, summary')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE) // one extra row tells us there is a next page
  if (plate) query = query.eq('plate', plate)
  const { data, error } = await query
  if (error) throw new Error('Could not load reports')

  const rows = (data ?? []).slice(0, PAGE_SIZE)
  const hasNext = (data ?? []).length > PAGE_SIZE
  const linkClass =
    'inline-flex min-h-11 items-center rounded-xl border-[1.5px] border-line px-4 font-bold text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue'

  return (
    <>
      {search}
      {rows.length === 0 ? (
        <p className="mt-6 text-muted">No reports found</p>
      ) : (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {rows.map((r) => (
            <li key={r.id} data-testid="report-row">
              <Link href={`/reports/${r.id}`} className="block p-3 hover:bg-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Plate value={r.plate_display} size="sm" />
                  <span className="text-sm text-muted">{PLATFORM_LABELS[r.platform]}</span>
                  <SourceLabel source={r.source_type} />
                  <span className="text-sm text-muted">{r.incident_date}</span>
                  <StatusChip status={r.status} />
                </div>
                <p className="mt-1 text-sm text-ink">
                  {r.summary.length > 120 ? `${r.summary.slice(0, 120)}…` : r.summary}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(pageNum > 1 || hasNext) && (
        <nav aria-label="Pagination" className="mt-4 flex items-center gap-3 text-sm">
          {pageNum > 1 && (
            <Link href={href(rawPlate, pageNum - 1)} className={linkClass}>
              Prev
            </Link>
          )}
          <span className="text-muted">Page {pageNum}</span>
          {hasNext && (
            <Link href={href(rawPlate, pageNum + 1)} className={linkClass}>
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  )
}
