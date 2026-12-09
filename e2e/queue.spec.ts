import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'

function readEnv(file: string, key: string): string {
  const env = readFileSync(path.resolve(process.cwd(), file), 'utf8')
  const m = env.match(new RegExp(`^${key}=(.*)$`, 'm'))
  if (!m) throw new Error(`${key} not found in ${file}`)
  return m[1].trim().replace(/^["']|["']$/g, '')
}

const SUPABASE_URL = readEnv('.env.local', 'NEXT_PUBLIC_SUPABASE_URL')
const SERVICE_KEY = readEnv('.env.local', 'SUPABASE_SERVICE_ROLE_KEY')
const PUBLIC_SITE = 'http://localhost:3000'

// 1x1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

// React inserts <!-- --> between adjacent text nodes in SSR output; strip them so text matches.
async function publicHtml(request: APIRequestContext, plate: string) {
  return (await request.get(`${PUBLIC_SITE}/plate/${plate}`)).text().then((t) => t.replaceAll('<!-- -->', ''))
}

async function signIn(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(readEnv('../aywait.ph-backend/.env', 'DEV_USER_PASSWORD'))
  await page.getByRole('button', { name: 'Sign in' }).click()
}

// The seeded evidence_path has no real object; give DEF4321 a real tiny PNG (service role, Storage REST).
test.beforeAll(async () => {
  const objectPath = 'e2e/def4321-booking.png'
  const headers = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` }
  const up = await fetch(`${SUPABASE_URL}/storage/v1/object/evidence/${objectPath}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'image/png', 'x-upsert': 'true' },
    body: PNG,
  })
  if (!up.ok) throw new Error(`upload failed: ${up.status} ${await up.text()}`)
  const patch = await fetch(`${SUPABASE_URL}/rest/v1/reports?plate=eq.DEF4321`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ evidence_path: objectPath }),
  })
  if (!patch.ok) throw new Error(`patch failed: ${patch.status} ${await patch.text()}`)
})

test('moderator publishes and rejects pending reports', async ({ page, request }) => {
  await signIn(page, 'admin@aywait.test')
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()

  const def = page.getByRole('article').filter({ hasText: 'DEF 4321' })
  const ghi = page.getByRole('article').filter({ hasText: 'GHI 7890' })
  await expect(def).toBeVisible()
  await expect(ghi).toBeVisible()
  await expect(def.getByText('JoyRide')).toBeVisible()
  await expect(def.getByText('Unsafe gear')).toBeVisible()
  await expect(def.getByText('Verified booking')).toBeVisible()

  // Signed screenshot URL
  const link = def.getByRole('link', { name: 'View screenshot' })
  await expect(link).toHaveAttribute('href', /token=/)
  const shot = await request.get((await link.getAttribute('href'))!)
  expect(shot.ok()).toBe(true)

  // Not public before moderation
  expect(await publicHtml(request, 'DEF4321')).toContain('No reports for this plate yet')

  // Publish DEF4321
  await def.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('article').filter({ hasText: 'DEF 4321' })).toHaveCount(0)
  await expect(page.getByRole('article').filter({ hasText: 'GHI 7890' })).toBeVisible()
  await expect.poll(() => publicHtml(request, 'DEF4321')).toContain('1 report')

  // Reject GHI7890 with a note
  const note = 'Screenshot does not match the plate'
  await ghi.getByLabel('Note').fill(note)
  await ghi.getByRole('button', { name: 'Reject' }).click()
  await expect(page.getByRole('article').filter({ hasText: 'GHI 7890' })).toHaveCount(0)
  await expect(page.getByText('No reports waiting for review')).toBeVisible()
  const rowRes = await request.get(`${SUPABASE_URL}/rest/v1/reports?plate=eq.GHI7890&select=status,admin_note,reviewed_by,reviewed_at`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  })
  const [row] = await rowRes.json()
  expect(row.status).toBe('rejected')
  expect(row.admin_note).toBe(note)
  expect(row.reviewed_by).not.toBeNull()
  expect(row.reviewed_at).not.toBeNull()
  expect(await publicHtml(request, 'GHI7890')).toContain('No reports for this plate yet')
})
