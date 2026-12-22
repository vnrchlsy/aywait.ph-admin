import { Suspense } from 'react'
import { requireAdmin } from '@/lib/auth'
import { otherReportsBySameReporter } from '@/lib/sameReporter'
import { createServerSupabase } from '@/lib/supabase/server'
import { QueueItem } from '@/components/QueueItem'

export default function QueuePage() {
  return (
    <div>
      <h1 className="text-2xl font-black">Queue</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <QueueList />
      </Suspense>
    </div>
  )
}

async function QueueList() {
  await requireAdmin()
  const supabase = await createServerSupabase()
  const { data: reports, error } = await supabase
    .from('reports')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
  if (error) throw new Error('Could not load the queue')

  // Any status counts: a passenger's earlier reports on the plate matter even if already decided.
  const plates = [...new Set((reports ?? []).map((r) => r.plate))]
  const { data: onPlates, error: platesError } = plates.length
    ? await supabase.from('reports').select('id, plate, submitted_by, source_type').in('plate', plates)
    : { data: [], error: null }
  if (platesError) throw new Error('Could not load the queue')

  const items = await Promise.all(
    (reports ?? []).map(async (report) => {
      let screenshotUrl: string | null = null
      if (report.evidence_path) {
        const { data } = await supabase.storage.from('evidence').createSignedUrl(report.evidence_path, 600)
        screenshotUrl = data?.signedUrl ?? null
      }
      return { report, screenshotUrl, sameReporter: otherReportsBySameReporter(report, onPlates ?? []) }
    }),
  )

  return items.length === 0 ? (
    <p className="mt-6 text-muted">No reports waiting for review</p>
  ) : (
    <div className="mt-4 space-y-4">
      {items.map(({ report, screenshotUrl, sameReporter }) => (
        <QueueItem key={report.id} report={report} screenshotUrl={screenshotUrl} sameReporter={sameReporter} />
      ))}
    </div>
  )
}
