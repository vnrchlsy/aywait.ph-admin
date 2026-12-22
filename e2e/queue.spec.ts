import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { publicSummaries, serviceHeaders, serviceRows } from './rest'

function readEnv(file: string, key: string): string {
  const env = readFileSync(path.resolve(process.cwd(), file), 'utf8')
  const m = env.match(new RegExp(`^${key}=(.*)$`, 'm'))
  if (!m) throw new Error(`${key} not found in ${file}`)
  return m[1].trim().replace(/^["']|["']$/g, '')
}

const SUPABASE_URL = readEnv('.env.local', 'NEXT_PUBLIC_SUPABASE_URL')
const SERVICE_KEY = readEnv('.env.local', 'SUPABASE_SERVICE_ROLE_KEY')

// 1x1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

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
  expect(await publicSummaries(request, 'DEF4321')).toHaveLength(0)

  // Publish DEF4321
  await def.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('article').filter({ hasText: 'DEF 4321' })).toHaveCount(0)
  await expect(page.getByRole('article').filter({ hasText: 'GHI 7890' })).toBeVisible()
  await expect.poll(() => publicSummaries(request, 'DEF4321')).toHaveLength(1)
  const [published] = await serviceRows(request, 'reports?plate=eq.DEF4321&select=status')
  expect(published.status).toBe('verified')

  // Reports list shows it as VERIFIED
  await page.goto('/reports?plate=DEF4321')
  await expect(page.locator('[data-status="verified"]')).toHaveText(/VERIFIED/)
  await page.goto('/')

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
  expect(row.status).toBe('archived')
  expect(row.admin_note).toBe(note)
  expect(row.reviewed_by).not.toBeNull()
  expect(row.reviewed_at).not.toBeNull()
  expect(await publicSummaries(request, 'GHI7890')).toHaveLength(0)
  await page.goto('/reports?plate=GHI7890')
  await expect(page.locator('[data-status="archived"]')).toHaveText(/ARCHIVED/)
})

test('nav has Queue, Disputes, Reports, Add from post', async ({ page }) => {
  await signIn(page, 'admin@aywait.test')
  const nav = page.getByRole('navigation', { name: 'Admin' })
  await expect(nav.getByRole('link', { name: /^Disputes/ })).toHaveAttribute('href', '/reviews')
  await expect(nav.getByRole('link', { name: /^Queue/ })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Reports' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Add from post' })).toBeVisible()
})

test('the queue warns when one passenger sent several reports on a plate', async ({ page, request }) => {
  const headers = { ...serviceHeaders, Prefer: 'return=representation' }
  const [passenger] = await serviceRows(request, 'profiles?select=id&role=eq.passenger&limit=1')
  const row = (n: number) => ({
    plate_display: 'SMR 1234', platform: 'grab', categories: ['other'], summary: `Same reporter ${n}`,
    incident_date: '2026-12-01', source_type: 'verified_booking', evidence_path: `seed/smr-${n}.png`, submitted_by: passenger.id,
  })
  try {
    const res = await request.post(`${SUPABASE_URL}/rest/v1/reports`, { headers, data: [row(1), row(2)] })
    expect(res.ok(), await res.text()).toBe(true)
    await signIn(page, 'admin@aywait.test')
    const cards = page.getByRole('article').filter({ hasText: 'SMR 1234' })
    await expect(cards).toHaveCount(2)
    await expect(cards.first()).toContainText('Same reporter: 1 other report on this plate')
  } finally {
    await request.delete(`${SUPABASE_URL}/rest/v1/reports?plate=eq.SMR1234`, { headers })
  }
})
