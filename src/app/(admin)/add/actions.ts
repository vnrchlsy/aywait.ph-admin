'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { normalizePlate } from '@/lib/plate'
import { postReportSchema } from '@/lib/schemas'

export type AddReportResult =
  | { ok: true; plate: string }
  | { ok: false; error: string; field?: string }

const SAVE_ERROR = 'Could not save. Check the fields and try again.'

function text(formData: FormData, key: string): string | undefined {
  const v = formData.get(key)
  return typeof v === 'string' ? v : undefined
}

export async function addReportFromPost(formData: FormData): Promise<AddReportResult> {
  const { userId } = await requireAdmin()

  const parsed = postReportSchema.safeParse({
    sourceSite: text(formData, 'sourceSite'),
    sourceUrl: text(formData, 'sourceUrl'),
    platform: text(formData, 'platform'),
    plate: text(formData, 'plate'),
    incidentDate: text(formData, 'incidentDate'),
    incidentTime: text(formData, 'incidentTime'),
    area: text(formData, 'area'),
    categories: formData.getAll('categories').filter((v): v is string => typeof v === 'string'),
    summary: text(formData, 'summary'),
  })
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue.path[0]
    return { ok: false, error: issue.message, field: typeof field === 'string' ? field : undefined }
  }
  const input = parsed.data
  const plate = normalizePlate(input.plate)
  if (!plate) return { ok: false, error: 'Enter a valid plate number', field: 'plate' }

  const supabase = await createServerSupabase()
  const { error } = await supabase.from('reports').insert({
    plate, // the database trigger recomputes this from plate_display
    plate_display: input.plate.trim().toUpperCase(),
    platform: input.platform,
    categories: input.categories,
    summary: input.summary,
    incident_date: input.incidentDate,
    incident_time: input.incidentTime || null,
    area: input.area || null,
    source_type: 'public_post',
    source_site: input.sourceSite,
    source_url: input.sourceUrl,
    status: 'published',
    submitted_by: userId,
    reviewed_by: userId,
    reviewed_at: new Date().toISOString(),
  })
  if (error) {
    console.error('addReportFromPost insert failed:', error.code, error.message)
    return { ok: false, error: SAVE_ERROR }
  }

  revalidatePath('/')
  return { ok: true, plate }
}
