import { Suspense } from 'react'
import { after } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import type { Database } from '@/lib/database.types'
import { dueState } from '@/lib/disputeTime'
import { publicEnv } from '@/lib/env'
import { DISPUTE_REASON_LABELS, PLATFORM_LABELS } from '@/lib/labels'
import { purgeOldProofs, supabaseProofStore } from '@/lib/proofPurge'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { createServerSupabase } from '@/lib/supabase/server'
import { DisputeList, type DisputeView } from '@/components/DisputeItem'

const PROOF_URL_SECONDS = 600

type ReportRow = Pick<
  Database['public']['Tables']['reports']['Row'],
  'id' | 'summary' | 'plate' | 'plate_display' | 'incident_date' | 'platform' | 'status'
>

export default function DisputesPage() {
  return (
    <div>
      <h1 className="text-2xl font-black">Disputes</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <DisputeQueue />
      </Suspense>
    </div>
  )
}

async function DisputeQueue() {
  await requireAdmin()

  // Purge-on-access: delete proof photos of disputes decided more than 30 days ago. Runs after the
  // response with the service role (admins cannot delete from the bucket); a failure never breaks the page.
  after(async () => {
    try {
      await purgeOldProofs(supabaseProofStore(createAdminSupabase()), new Date())
    } catch (err) {
      console.error('Proof purge skipped:', err instanceof Error ? err.message : 'unknown error')
    }
  })

  const supabase = await createServerSupabase()
  // Oldest first. A dispute is overdue exactly when it is older than 48 h, so oldest-first already
  // lists every overdue dispute before the rest.
  const { data: disputes, error } = await supabase
    .from('review_requests')
    .select('id, plate, report_id, reason, message, contact_email, proof_path, created_at')
    .eq('status', 'open')
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw new Error('Could not load disputes')

  const reportIds = [...new Set((disputes ?? []).flatMap((d) => (d.report_id ? [d.report_id] : [])))]
  const reports = new Map<string, ReportRow>()
  if (reportIds.length > 0) {
    const { data, error: reportError } = await supabase
      .from('reports')
      .select('id, summary, plate, plate_display, incident_date, platform, status')
      .in('id', reportIds)
    if (reportError) throw new Error('Could not load disputes')
    for (const r of data ?? []) reports.set(r.id, r)
  }

  const now = new Date()
  const base = publicEnv().publicSiteUrl
  const items: DisputeView[] = await Promise.all(
    (disputes ?? []).map(async (d) => {
      const report = d.report_id ? reports.get(d.report_id) : undefined
      let proofUrl: string | null = null
      if (d.proof_path) {
        const { data } = await supabase.storage.from('dispute-proof').createSignedUrl(d.proof_path, PROOF_URL_SECONDS)
        proofUrl = data?.signedUrl ?? null
      }
      return {
        id: d.id,
        plate: d.plate,
        publicUrl: `${base}/plate/${encodeURIComponent(d.plate)}`,
        reasonLabel: DISPUTE_REASON_LABELS[d.reason],
        message: d.message,
        contactEmail: d.contact_email,
        createdAt: d.created_at,
        due: dueState(new Date(d.created_at), now),
        hasReport: !!d.report_id,
        report: report
          ? {
              summary: report.summary,
              incidentDate: report.incident_date,
              platform: PLATFORM_LABELS[report.platform],
              status: report.status,
              otherPlate: report.plate !== d.plate ? report.plate_display : null,
            }
          : null,
        hasProof: !!d.proof_path,
        proofUrl,
      }
    }),
  )

  return <DisputeList items={items} />
}
