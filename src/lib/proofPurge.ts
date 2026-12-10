import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

// Dispute proof photos (possibly ID documents) are kept only while needed: each is deleted, and its
// path cleared, once the dispute was decided more than 30 days ago. Runs on access (Disputes page load)
// with the moderator's own session: storage policy dispute_proof_admin_delete allows the delete, and
// review_requests_admin_all the update. No service role.

const DAY = 86_400_000
export const PROOF_RETENTION_DAYS = 30

export type PurgeRow = {
  id: string
  status: Database['public']['Enums']['review_status']
  resolved_at: string | null
  proof_path: string | null
}

export type ProofStore = {
  /** Decided disputes that still have a proof path, resolved before `before` (ISO time). */
  listResolvedWithProof(before: string): Promise<PurgeRow[]>
  /** Deletes the objects; returns the paths actually deleted (storage skips what RLS hides). Throws on failure. */
  deleteObjects(paths: string[]): Promise<string[]>
  clearProofPaths(ids: string[]): Promise<void>
}

function cutoff(now: Date): Date {
  return new Date(now.getTime() - PROOF_RETENTION_DAYS * DAY)
}

/** The rows whose proof is due for deletion: decided (not open), with proof, resolved more than 30 days ago. */
export function proofsToPurge(rows: PurgeRow[], now: Date): { id: string; proof_path: string }[] {
  const before = cutoff(now).getTime()
  return rows.flatMap((r) =>
    r.status !== 'open' && r.proof_path && r.resolved_at && new Date(r.resolved_at).getTime() < before
      ? [{ id: r.id, proof_path: r.proof_path }]
      : [],
  )
}

/**
 * Deletes due proof objects, then clears the paths of those confirmed deleted (a path is never cleared
 * while its object may remain, so a failed or refused delete is retried on the next load).
 * Never throws; returns how many were purged.
 */
export async function purgeOldProofs(store: ProofStore, now: Date): Promise<number> {
  try {
    const due = proofsToPurge(await store.listResolvedWithProof(cutoff(now).toISOString()), now)
    if (due.length === 0) return 0
    const deleted = new Set(await store.deleteObjects(due.map((d) => d.proof_path)))
    const ids = due.filter((d) => deleted.has(d.proof_path)).map((d) => d.id)
    if (ids.length < due.length) console.error(`Proof purge: ${due.length - ids.length} object(s) not deleted`)
    if (ids.length === 0) return 0
    await store.clearProofPaths(ids)
    return ids.length
  } catch (err) {
    console.error('Proof purge failed:', err instanceof Error ? err.message : 'unknown error')
    return 0
  }
}

/** ProofStore over the moderator's own (cookie) client. */
export function supabaseProofStore(db: SupabaseClient<Database>): ProofStore {
  return {
    async listResolvedWithProof(before) {
      const { data, error } = await db
        .from('review_requests')
        .select('id, status, resolved_at, proof_path')
        .neq('status', 'open')
        .not('proof_path', 'is', null)
        .lt('resolved_at', before)
        .limit(100)
      if (error) throw new Error(`list: ${error.message}`)
      return data ?? []
    },
    async deleteObjects(paths) {
      const { data, error } = await db.storage.from('dispute-proof').remove(paths)
      if (error) throw new Error(`delete: ${error.message}`)
      return (data ?? []).map((o) => o.name)
    },
    async clearProofPaths(ids) {
      const { error } = await db.from('review_requests').update({ proof_path: null }).in('id', ids)
      if (error) throw new Error(`clear: ${error.message}`)
    },
  }
}
