'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'

export type ActionResult = { ok: true } | { ok: false; error: string }

async function moderate(
  id: string,
  status: 'published' | 'rejected',
  note?: string,
): Promise<ActionResult> {
  const { userId } = await requireAdmin()
  const adminNote = note?.trim().slice(0, 500) || null

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('reports')
    .update({
      status,
      reviewed_by: userId,
      reviewed_at: new Date().toISOString(),
      admin_note: adminNote,
    })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id')

  if (error) return { ok: false, error: 'Could not update the report. Try again.' }
  if (!data || data.length === 0) return { ok: false, error: 'This report was already handled.' }

  revalidatePath('/')
  revalidatePath('/', 'layout')
  return { ok: true }
}

export async function publishReport(id: string): Promise<ActionResult> {
  return moderate(id, 'published')
}

export async function rejectReport(id: string, note?: string): Promise<ActionResult> {
  return moderate(id, 'rejected', note)
}
