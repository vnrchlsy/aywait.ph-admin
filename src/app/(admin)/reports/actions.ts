'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import { sendMail } from '@/lib/mailer'
import { outcomeEmail } from '@/lib/outcomeEmail'
import { createServerSupabase } from '@/lib/supabase/server'
import { normalizePlate } from '@/lib/plate'
import { postReportSchema, reportFieldsSchema, SOURCE_SITES } from '@/lib/schemas'

export type ReportActionResult = { ok: true } | { ok: false; error: string; field?: string }

const SAVE_ERROR = 'Could not save. Check the fields and try again.'

function text(formData: FormData, key: string): string | undefined {
  const v = formData.get(key)
  return typeof v === 'string' ? v : undefined
}

function revalidate(id: string) {
  revalidatePath('/reports')
  revalidatePath(`/reports/${id}`)
  revalidatePath('/', 'layout') // nav counts
}

export async function updateReport(id: string, formData: FormData): Promise<ReportActionResult> {
  await requireAdmin()
  if (typeof id !== 'string' || !id || !(formData instanceof FormData)) {
    return { ok: false, error: 'Invalid request.' }
  }

  const supabase = await createServerSupabase()
  const { data: existing, error: loadError } = await supabase
    .from('reports')
    .select('id, source_type')
    .eq('id', id)
    .maybeSingle()
  if (loadError) return { ok: false, error: SAVE_ERROR }
  if (!existing) return { ok: false, error: 'Report not found.' }

  const isPost = existing.source_type === 'public_post'
  const fields = {
    platform: text(formData, 'platform'),
    plate: text(formData, 'plate'),
    incidentDate: text(formData, 'incidentDate'),
    incidentTime: text(formData, 'incidentTime'),
    area: text(formData, 'area'),
    categories: formData.getAll('categories').filter((v): v is string => typeof v === 'string'),
    summary: text(formData, 'summary'),
  }
  // source_site / source_url are only read for public posts; verified bookings never get them.
  let source: { source_site: (typeof SOURCE_SITES)[number]; source_url: string } | null = null
  let parsed
  if (isPost) {
    const p = postReportSchema.safeParse({
      ...fields,
      sourceSite: text(formData, 'sourceSite'),
      sourceUrl: text(formData, 'sourceUrl'),
    })
    if (p.success) source = { source_site: p.data.sourceSite, source_url: p.data.sourceUrl }
    parsed = p
  } else {
    parsed = reportFieldsSchema.safeParse(fields)
  }
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue.path[0]
    return { ok: false, error: issue.message, field: typeof field === 'string' ? field : undefined }
  }
  const input = parsed.data
  const plate = normalizePlate(input.plate)
  if (!plate) return { ok: false, error: 'Enter a valid plate number', field: 'plate' }

  const { data, error } = await supabase
    .from('reports')
    .update({
      plate, // the database trigger recomputes this from plate_display
      plate_display: input.plate.trim().toUpperCase(),
      platform: input.platform,
      categories: input.categories,
      summary: input.summary,
      incident_date: input.incidentDate,
      incident_time: input.incidentTime || null,
      area: input.area || null,
      ...(source ?? {}),
    })
    .eq('id', id)
    .select('id')
  if (error) {
    console.error('updateReport failed:', error.code, error.message)
    return { ok: false, error: SAVE_ERROR }
  }
  if (!data || data.length === 0) return { ok: false, error: 'Report not found.' }

  revalidate(id)
  return { ok: true }
}

export type RemoveReportResult =
  | { ok: true; disputesClosed: number; emailed: number }
  | { ok: false; error: string }

/**
 * Archives a report. Any open dispute on it is closed as upheld in the same database call, which
 * returns those disputes; each disputer gets the upheld outcome email. A failed send never undoes the
 * removal (the result says how many emails went out).
 */
export async function removeReport(id: string, note?: string): Promise<RemoveReportResult> {
  await requireAdmin()
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'Invalid request.' }
  const adminNote = typeof note === 'string' ? note.trim().slice(0, 500) || null : null

  const supabase = await createServerSupabase()
  const { data: report, error: loadError } = await supabase
    .from('reports')
    .select('status, plate_display')
    .eq('id', id)
    .maybeSingle()
  if (loadError) {
    console.error('removeReport: load failed:', loadError.code, loadError.message)
    return { ok: false, error: 'Could not remove the report. Try again.' }
  }
  if (!report) return { ok: false, error: 'Report not found.' }
  if (report.status === 'archived') {
    revalidate(id)
    return { ok: false, error: 'Already removed.' }
  }

  // Atomic in the database: report -> archived and any open dispute on it -> removed (upheld).
  // Called with the admin's own session (not the service role); the function checks the role.
  const { data: closed, error } = await supabase.rpc('remove_report', { p_id: id, p_note: adminNote ?? undefined })
  if (error) {
    console.error('removeReport failed:', error.code, error.message)
    return { ok: false, error: 'Could not remove the report. Try again.' }
  }

  let emailed = 0
  for (const d of closed ?? []) {
    try {
      await sendMail({ to: d.contact_email, ...outcomeEmail({ plate: report.plate_display || d.plate, outcome: 'uphold' }) })
      emailed++
    } catch (err) {
      // Never log the address. The removal stands; the page says the email was not sent.
      const code = (err as { code?: unknown } | null)?.code
      console.error('removeReport: outcome email not sent:', typeof code === 'string' ? code : 'send failed')
    }
  }

  revalidate(id)
  revalidatePath('/reviews')
  return { ok: true, disputesClosed: closed?.length ?? 0, emailed }
}
