'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import { sendMail } from '@/lib/mailer'
import { outcomeEmail, type DisputeOutcome } from '@/lib/outcomeEmail'
import { createServerSupabase } from '@/lib/supabase/server'

export type DisputeActionResult =
  | { ok: true; outcome: DisputeOutcome; reportMoved: boolean; emailed: boolean }
  | { ok: false; error: string; closed?: true }

const input = z.object({
  id: z.uuid(),
  outcome: z.enum(['uphold', 'reject']),
  note: z.string().trim().max(500, 'Note must be 500 characters or fewer.').optional(),
})

type Db = Awaited<ReturnType<typeof createServerSupabase>>

/** The plate as shown everywhere else (the disputed report's plate_display, e.g. "ABC 1234"). */
async function displayPlate(supabase: Db, disputeId: string, fallback: string): Promise<string> {
  const { data: dispute } = await supabase.from('review_requests').select('report_id').eq('id', disputeId).maybeSingle()
  if (!dispute?.report_id) return fallback
  const { data: report } = await supabase.from('reports').select('plate_display').eq('id', dispute.report_id).maybeSingle()
  return report?.plate_display ?? fallback
}

function revalidate() {
  revalidatePath('/reviews')
  revalidatePath('/reports')
  revalidatePath('/', 'layout') // nav counts
}

/**
 * Uphold (report archived) or Reject (report public again) one open dispute. The decision is one
 * database function, run as the signed-in moderator; nothing here updates the tables directly.
 * The outcome email goes out only when this call moved the report, and a failed send never undoes it.
 */
export async function resolveDispute(id: string, outcome: DisputeOutcome, note?: string): Promise<DisputeActionResult> {
  await requireAdmin()
  const parsed = input.safeParse({ id, outcome, note })
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false, error: issue.path[0] === 'note' ? issue.message : 'Invalid request.' }
  }
  const adminNote = parsed.data.note || undefined

  const supabase = await createServerSupabase()
  const { data, error } = await supabase.rpc('resolve_dispute', {
    p_id: parsed.data.id,
    p_outcome: parsed.data.outcome,
    p_note: adminNote,
  })
  if (error) {
    if (error.message.includes('dispute_not_open')) {
      revalidate()
      return { ok: false, error: 'Already resolved.', closed: true }
    }
    console.error('resolveDispute failed:', error.code, error.message)
    return { ok: false, error: 'Could not resolve the dispute. Try again.' }
  }
  const row = data?.[0]
  if (!row) {
    console.error('resolveDispute: no row returned')
    return { ok: false, error: 'Could not resolve the dispute. Try again.' }
  }

  let emailed = false
  if (row.report_moved) {
    try {
      const plate = await displayPlate(supabase, parsed.data.id, row.plate)
      await sendMail({ to: row.contact_email, ...outcomeEmail({ plate, outcome: parsed.data.outcome, note: adminNote }) })
      emailed = true
    } catch (err) {
      // Never log the address. The decision stands; the card says the email was not sent.
      const code = (err as { code?: unknown } | null)?.code
      console.error('resolveDispute: outcome email not sent:', typeof code === 'string' ? code : 'send failed')
    }
  }

  revalidate()
  return { ok: true, outcome: parsed.data.outcome, reportMoved: row.report_moved, emailed }
}
