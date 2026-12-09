import { Suspense } from 'react'
import { requireAdmin } from '@/lib/auth'
import { publicEnv } from '@/lib/env'
import { createServerSupabase } from '@/lib/supabase/server'
import { ReviewItem } from '@/components/ReviewItem'

// Same labels as the public site's review form.
const REASON_LABELS = {
  wrong_plate: 'Wrong plate',
  false_report: 'The report is false',
  other: 'Other',
} as const

export default function ReviewsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Review requests</h1>
      <Suspense fallback={<p className="mt-6 text-slate-600">Loading…</p>}>
        <ReviewList />
      </Suspense>
    </div>
  )
}

async function ReviewList() {
  await requireAdmin()
  const supabase = await createServerSupabase()
  const { data: requests, error } = await supabase
    .from('review_requests')
    .select('*')
    .eq('status', 'open')
    .order('created_at', { ascending: true })
  if (error) throw new Error('Could not load review requests')

  const reportIds = [...new Set((requests ?? []).flatMap((r) => (r.report_id ? [r.report_id] : [])))]
  const summaries = new Map<string, { summary: string; plate: string; plate_display: string }>()
  if (reportIds.length > 0) {
    const { data: reports, error: reportError } = await supabase
      .from('reports')
      .select('id, summary, plate, plate_display')
      .in('id', reportIds)
    if (reportError) throw new Error('Could not load review requests')
    for (const r of reports ?? []) summaries.set(r.id, r)
  }

  if (!requests || requests.length === 0) {
    return <p className="mt-6 text-slate-600">No open review requests</p>
  }
  const base = publicEnv().publicSiteUrl
  return (
    <div className="mt-4 space-y-4">
      {requests.map((r) => {
        const report = r.report_id ? summaries.get(r.report_id) : undefined
        return (
          <ReviewItem
            key={r.id}
            id={r.id}
            plate={r.plate}
            reportPlate={report && report.plate !== r.plate ? report.plate_display : null}
            publicUrl={`${base}/plate/${encodeURIComponent(r.plate)}`}
            reasonLabel={REASON_LABELS[r.reason]}
            message={r.message}
            contactEmail={r.contact_email}
            createdAt={r.created_at}
            hasReport={!!r.report_id}
            reportSummary={report?.summary ?? null}
          />
        )
      })}
    </div>
  )
}
