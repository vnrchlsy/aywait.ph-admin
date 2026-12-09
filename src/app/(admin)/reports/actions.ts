'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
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

export async function removeReport(id: string, note?: string): Promise<ReportActionResult> {
  const { userId } = await requireAdmin()
  if (typeof id !== 'string' || !id) return { ok: false, error: 'Invalid request.' }
  const adminNote = typeof note === 'string' ? note.trim().slice(0, 500) || null : null

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('reports')
    .update({
      status: 'removed',
      admin_note: adminNote,
      reviewed_by: userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id)
    .neq('status', 'removed')
    .select('id')
  if (error) {
    console.error('removeReport failed:', error.code, error.message)
    return { ok: false, error: 'Could not remove the report. Try again.' }
  }

  revalidate(id)
  if (!data || data.length === 0) {
    const { data: row } = await supabase.from('reports').select('status').eq('id', id).maybeSingle()
    return { ok: false, error: row?.status === 'removed' ? 'Already removed.' : 'Report not found.' }
  }
  return { ok: true }
}
