'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'

export type ReviewActionResult = { ok: true } | { ok: false; error: string }

export async function resolveReview(
  id: string,
  outcome: 'kept' | 'removed',
  note?: string,
): Promise<ReviewActionResult> {
  const { userId } = await requireAdmin()
  if (typeof id !== 'string' || !id) return { ok: false, error: 'Invalid request.' }
  if (outcome !== 'kept' && outcome !== 'removed') return { ok: false, error: 'Invalid request.' }
  if (note !== undefined && typeof note !== 'string') return { ok: false, error: 'Invalid request.' }
  const trimmed = (note ?? '').trim()
  if (trimmed.length > 500) return { ok: false, error: 'Note must be 500 characters or fewer.' }
  const adminNote = trimmed || null
  const now = new Date().toISOString()

  const supabase = await createServerSupabase()
  const { data: request, error: loadError } = await supabase
    .from('review_requests')
    .select('id, status, report_id')
    .eq('id', id)
    .maybeSingle()
  if (loadError) {
    console.error('resolveReview load failed:', loadError.code, loadError.message)
    return { ok: false, error: 'Could not resolve the request. Try again.' }
  }
  if (!request) {
    revalidatePath('/reviews')
    return { ok: false, error: 'Request not found.' }
  }
  if (request.status !== 'open') {
    revalidatePath('/reviews')
    return { ok: false, error: 'This request was already handled.' }
  }

  // Remove the report first: if the request update then fails, the report stays removed (safe side).
  if (outcome === 'removed' && request.report_id) {
    const { error } = await supabase
      .from('reports')
      .update({ status: 'archived', admin_note: adminNote, reviewed_by: userId, reviewed_at: now })
      .eq('id', request.report_id)
      .neq('status', 'archived')
    if (error) {
      console.error('resolveReview report update failed:', error.code, error.message)
      return { ok: false, error: 'Could not remove the report. Try again.' }
    }
  }

  const { data, error } = await supabase
    .from('review_requests')
    .update({ status: outcome, resolved_by: userId, resolved_at: now, admin_note: adminNote })
    .eq('id', id)
    .eq('status', 'open')
    .select('id')
  if (error) {
    console.error('resolveReview request update failed:', error.code, error.message)
    return { ok: false, error: 'Could not resolve the request. Try again.' }
  }

  revalidatePath('/reviews')
  revalidatePath('/reports')
  revalidatePath('/', 'layout') // nav counts
  if (!data || data.length === 0) return { ok: false, error: 'This request was already handled.' }
  return { ok: true }
}
