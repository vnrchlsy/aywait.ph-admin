import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { SOURCE_LABELS } from '@/lib/labels'
import { StatusChip } from '@/components/StatusChip'
import { EditReportForm } from './EditReportForm'
import { RemoveReport } from './RemoveReport'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function ReportPage({ params }: PageProps<'/reports/[id]'>) {
  return (
    <div>
      <p className="text-sm">
        <Link href="/reports" className="inline-flex min-h-11 items-center text-blue underline">
          All reports
        </Link>
      </p>
      <h1 className="text-2xl font-black">Report</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <ReportDetail params={params} />
      </Suspense>
    </div>
  )
}

async function ReportDetail({ params }: { params: PageProps<'/reports/[id]'>['params'] }) {
  await requireAdmin()
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const supabase = await createServerSupabase()
  const { data: report, error } = await supabase.from('reports').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error('Could not load the report')
  if (!report) notFound()

  return (
    <div className="mt-2 max-w-xl">
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <StatusChip status={report.status} />
        <span>{SOURCE_LABELS[report.source_type]}</span>
      </p>
      {report.admin_note && (
        <p className="mt-3 rounded-xl border border-line bg-soft p-3 text-sm text-ink">
          <span className="font-bold">Admin note:</span> {report.admin_note}
        </p>
      )}
      <EditReportForm report={report} />
      {report.status !== 'removed' && <RemoveReport id={report.id} />}
    </div>
  )
}
