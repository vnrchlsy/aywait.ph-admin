import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { normalizePlate } from '@/lib/plate'
import { PLATFORM_LABELS, SOURCE_LABELS } from '@/lib/labels'
import { StatusChip } from '@/components/StatusChip'

const PAGE_SIZE = 50

export default function ReportsPage({ searchParams }: PageProps<'/reports'>) {
  return (
    <div>
      <h1 className="text-2xl font-bold">Reports</h1>
      <Suspense fallback={<p className="mt-6 text-slate-600">Loading…</p>}>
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
          className="w-full rounded border border-slate-300 p-2"
        />
      </label>
      <button type="submit" className="rounded bg-navy px-4 py-2 text-white hover:opacity-90">
        Search
      </button>
    </form>
  )

  if (rawPlate && !plate) {
    return (
      <>
        {search}
        <p className="mt-6 text-slate-600">Enter a valid plate number</p>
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
  const linkClass = 'rounded border border-slate-300 px-3 py-1 hover:bg-slate-50'

  return (
    <>
      {search}
      {rows.length === 0 ? (
        <p className="mt-6 text-slate-600">No reports found</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {rows.map((r) => (
            <li key={r.id} data-testid="report-row">
              <Link href={`/reports/${r.id}`} className="block p-3 hover:bg-slate-50">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-bold">{r.plate_display}</span>
                  <span className="text-sm text-slate-600">{PLATFORM_LABELS[r.platform]}</span>
                  <span className="text-sm text-slate-600">{SOURCE_LABELS[r.source_type]}</span>
                  <span className="text-sm text-slate-600">{r.incident_date}</span>
                  <StatusChip status={r.status} />
                </div>
                <p className="mt-1 text-sm text-slate-700">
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
          <span className="text-slate-600">Page {pageNum}</span>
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
