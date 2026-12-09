import { readFileSync } from 'node:fs'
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
