import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import type { APIRequestContext } from '@playwright/test'

export function readEnv(file: string, key: string): string {
  const env = readFileSync(path.resolve(process.cwd(), file), 'utf8')
  const m = env.match(new RegExp(`^${key}=(.*)$`, 'm'))
  if (!m) throw new Error(`${key} not found in ${file}`)
  return m[1].trim().replace(/^["']|["']$/g, '')
}

export const SUPABASE_URL = readEnv('.env.local', 'NEXT_PUBLIC_SUPABASE_URL')
const SERVICE_KEY = readEnv('.env.local', 'SUPABASE_SERVICE_ROLE_KEY')
const ANON_KEY = readEnv('.env.local', 'NEXT_PUBLIC_SUPABASE_ANON_KEY')

export const serviceHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
}

// What the public site reads: the anon view of verified reports only.
export async function publicSummaries(request: APIRequestContext, plate: string): Promise<string[]> {
  const res = await request.get(`${SUPABASE_URL}/rest/v1/public_reports?plate=eq.${plate}&select=summary`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
  })
  return ((await res.json()) as { summary: string }[]).map((r) => r.summary)
}

export async function serviceRows(request: APIRequestContext, p: string) {
  const res = await request.get(`${SUPABASE_URL}/rest/v1/${p}`, { headers: serviceHeaders })
  return (await res.json()) as Record<string, unknown>[]
}

// ===== Dispute seeding (what the public dispute flow does, through the service role) =====

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

async function serviceCall(request: APIRequestContext, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', p: string, data?: unknown) {
  const res = await request.fetch(`${SUPABASE_URL}/rest/v1/${p}`, {
    method,
    headers: { ...serviceHeaders, Prefer: 'return=representation' },
    data,
  })
  if (!res.ok()) throw new Error(`${method} ${p}: ${res.status()} ${await res.text()}`)
  return res
}

let passengerId = ''

/**
 * One verified report for `plate`. The insert trigger rate-limits 5 per submitter per 24 h (counted on
 * created_at), so each row is backdated 3 days right after its insert (updates are not forced).
 */
export async function seedVerifiedReport(request: APIRequestContext, plate: string, summary: string): Promise<string> {
  if (!passengerId) {
    const [p] = await serviceRows(request, 'profiles?select=id&role=eq.passenger&limit=1')
    passengerId = p.id as string
  }
  const res = await serviceCall(request, 'POST', 'reports?select=id', {
    plate,
    plate_display: `${plate.slice(0, 3)} ${plate.slice(3)}`,
    platform: 'grab',
    incident_date: new Date(Date.now() - 5 * 86_400_000).toISOString().slice(0, 10),
    categories: ['overcharging'],
    summary,
    status: 'verified',
    source_type: 'verified_booking',
    evidence_path: `${passengerId}/dispute-${plate}.png`,
    submitted_by: passengerId,
  })
  const [{ id }] = (await res.json()) as { id: string }[]
  await serviceCall(request, 'PATCH', `reports?id=eq.${id}`, { created_at: new Date(Date.now() - 3 * 86_400_000).toISOString() })
  return id
}

// A 1x1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

export async function uploadProof(request: APIRequestContext, path: string): Promise<void> {
  const res = await request.post(`${SUPABASE_URL}/storage/v1/object/dispute-proof/${path}`, {
    headers: { apikey: serviceHeaders.apikey, Authorization: serviceHeaders.Authorization, 'Content-Type': 'image/png' },
    data: PNG,
  })
  if (!res.ok()) throw new Error(`upload ${path}: ${res.status()} ${await res.text()}`)
}

export async function proofExists(request: APIRequestContext, path: string): Promise<boolean> {
  const res = await request.get(`${SUPABASE_URL}/storage/v1/object/dispute-proof/${path}`, {
    headers: { apikey: serviceHeaders.apikey, Authorization: serviceHeaders.Authorization },
  })
  return res.ok()
}

/** Code request -> code check -> submit, as the public site does; the report becomes contested. */
export async function seedDispute(
  request: APIRequestContext,
  d: { reportId: string; email: string; reason: string; proofPath?: string },
): Promise<string> {
  const hash = sha256('246810')
  await serviceCall(request, 'POST', 'rpc/create_dispute_code', { p_email: d.email, p_code_hash: hash })
  const ok = await (await serviceCall(request, 'POST', 'rpc/check_dispute_code', { p_email: d.email, p_code_hash: hash })).json()
  if (ok !== true) throw new Error('dispute code not confirmed')
  const res = await serviceCall(request, 'POST', 'rpc/submit_dispute', {
    p_email: d.email,
    p_report_id: d.reportId,
    p_reason: d.reason,
    ...(d.proofPath ? { p_proof_path: d.proofPath } : {}),
  })
  return (await res.json()) as string
}

/** Moves a dispute's submission time back (the insert trigger forces created_at; updates are not forced). */
export async function backdateDispute(request: APIRequestContext, id: string, hours: number): Promise<void> {
  await serviceCall(request, 'PATCH', `review_requests?id=eq.${id}`, { created_at: new Date(Date.now() - hours * 3_600_000).toISOString() })
}

export async function servicePatch(request: APIRequestContext, p: string, data: unknown): Promise<void> {
  await serviceCall(request, 'PATCH', p, data)
}

/** Removes seeded disputes, their proof objects and reports for these plates. */
export async function cleanPlates(request: APIRequestContext, plates: string[]): Promise<void> {
  const list = plates.join(',')
  const rows = await serviceRows(request, `review_requests?select=proof_path&plate=in.(${list})`)
  const proofs = rows.map((r) => r.proof_path).filter((p): p is string => typeof p === 'string' && p.length > 0)
  if (proofs.length) {
    await request.delete(`${SUPABASE_URL}/storage/v1/object/dispute-proof`, { headers: serviceHeaders, data: { prefixes: proofs } })
  }
  await serviceCall(request, 'DELETE', `review_requests?plate=in.(${list})`)
  await serviceCall(request, 'DELETE', `reports?plate=in.(${list})`)
}

// ===== Local mail catcher (Mailpit) =====

const MAILPIT = 'http://127.0.0.1:54324/api/v1'

export async function mailsTo(request: APIRequestContext, email: string): Promise<{ subject: string; text: string }[]> {
  const res = await request.get(`${MAILPIT}/messages?limit=200`)
  const { messages } = (await res.json()) as { messages: { ID: string; Subject: string; To: { Address: string }[] }[] }
  const mine = messages.filter((m) => m.To.some((t) => t.Address.toLowerCase() === email.toLowerCase()))
  return Promise.all(
    mine.map(async (m) => {
      const full = (await (await request.get(`${MAILPIT}/message/${m.ID}`)).json()) as { Text: string }
      return { subject: m.Subject, text: full.Text }
    }),
  )
}
