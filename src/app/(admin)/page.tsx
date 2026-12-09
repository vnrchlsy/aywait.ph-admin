import { Suspense } from 'react'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { QueueItem } from '@/components/QueueItem'

export default function QueuePage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Queue</h1>
      <Suspense fallback={<p className="mt-6 text-slate-600">Loading…</p>}>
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

  const items = await Promise.all(
    (reports ?? []).map(async (report) => {
      let screenshotUrl: string | null = null
      if (report.evidence_path) {
        const { data } = await supabase.storage.from('evidence').createSignedUrl(report.evidence_path, 600)
        screenshotUrl = data?.signedUrl ?? null
      }
      return { report, screenshotUrl }
    }),
  )

  return items.length === 0 ? (
    <p className="mt-6 text-slate-600">No reports waiting for review</p>
  ) : (
    <div className="mt-4 space-y-4">
      {items.map(({ report, screenshotUrl }) => (
        <QueueItem key={report.id} report={report} screenshotUrl={screenshotUrl} />
      ))}
    </div>
  )
}
