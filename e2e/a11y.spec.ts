import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { backdateDispute, cleanPlates, seedDispute, seedVerifiedReport, uploadProof } from './rest'

function devPassword(): string {
  const env = readFileSync(path.resolve(process.cwd(), '../aywait.ph-backend/.env'), 'utf8')
  const m = env.match(/^DEV_USER_PASSWORD=(.*)$/m)
  if (!m) throw new Error('DEV_USER_PASSWORD not found in backend .env')
  return m[1].trim().replace(/^["']|["']$/g, '')
}

function readEnv(file: string, key: string): string {
  const env = readFileSync(path.resolve(process.cwd(), file), 'utf8')
  const m = env.match(new RegExp(`^${key}=(.*)$`, 'm'))
  if (!m) throw new Error(`${key} not found in ${file}`)
  return m[1].trim().replace(/^["']|["']$/g, '')
}

const SUPABASE_URL = readEnv('.env.local', 'NEXT_PUBLIC_SUPABASE_URL')
const SERVICE_KEY = readEnv('.env.local', 'SUPABASE_SERVICE_ROLE_KEY')
const headers = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' }
const PENDING_SUMMARY = 'Axe check pending report.'
const DISPUTE_PLATE = 'AXE2001'
const OVERDUE_PLATE = 'AXE2002'
const DISPUTE_SUMMARY = 'Axe check disputed report.'

async function post(request: APIRequestContext, table: string, body: Record<string, unknown>) {
  const res = await request.post(`${SUPABASE_URL}/rest/v1/${table}`, {
    headers: { ...headers, Prefer: 'return=representation' },
    data: body,
  })
  expect(res.ok()).toBe(true)
  return ((await res.json()) as { id: string }[])[0].id
}

let reportId = ''

// Seed one pending report and two open disputes (one with a proof photo, one overdue) so the item markup
// is scanned; removed afterwards so the other specs see the fixtures they expect.
test.beforeAll(async ({ request }) => {
  const res = await request.get(`${SUPABASE_URL}/rest/v1/reports?plate=eq.XYZ5678&status=eq.verified&limit=1`, { headers })
  const [base] = (await res.json()) as Record<string, unknown>[]
  const { id: _id, created_at: _c, ...clone } = base
  void _id
  void _c
  reportId = await post(request, 'reports', { ...clone, status: 'pending', summary: PENDING_SUMMARY, reviewed_by: null, reviewed_at: null })

  const proofPath = `e2e/axe-${Date.now()}.png`
  await uploadProof(request, proofPath)
  await seedDispute(request, {
    reportId: await seedVerifiedReport(request, DISPUTE_PLATE, DISPUTE_SUMMARY),
    email: `axe-${Date.now()}@dispute.test`,
    reason: 'wrong_plate',
    proofPath,
  })
  const overdueId = await seedDispute(request, {
    reportId: await seedVerifiedReport(request, OVERDUE_PLATE, 'Axe check overdue disputed report.'),
    email: `axe-overdue-${Date.now()}@dispute.test`,
    reason: 'new_owner',
  })
  await backdateDispute(request, overdueId, 49)
})

test.afterAll(async ({ request }) => {
  await cleanPlates(request, [DISPUTE_PLATE, OVERDUE_PLATE])
  await request.delete(`${SUPABASE_URL}/rest/v1/reports?id=eq.${reportId}`, { headers })
})

async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill('admin@aywait.test')
  await page.getByLabel('Password').fill(devPassword())
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
}

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const serious = violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
  expect(
    serious.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ') + ' :: ' + n.failureSummary) })),
  ).toEqual([])
}

const pages = [
  { url: '/', heading: 'Queue' },
  { url: '/add', heading: 'Add from post' },
  { url: '/reports', heading: 'Reports' },
  { url: '/reviews', heading: 'Disputes' },
]

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} mode`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await signIn(page)
    })

    for (const { url, heading } of pages) {
      test(`${url} has no serious accessibility violations`, async ({ page }) => {
        await page.goto(url)
        await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
        await expect(page.getByText('Loading…')).toHaveCount(0)
        if (url === '/') await expect(page.getByRole('article').filter({ hasText: PENDING_SUMMARY })).toBeVisible()
        if (url === '/reviews') {
          await expect(page.getByRole('article').filter({ hasText: DISPUTE_SUMMARY }).getByRole('img', { name: 'Proof image' })).toBeVisible()
          await expect(page.getByText(/OVERDUE by/)).toBeVisible()
        }
        if (url === '/reports') await expect(page.getByTestId('report-row').filter({ hasText: PENDING_SUMMARY })).toBeVisible()
        await check(page)
      })
    }

    test('/reviews confirm step has no serious accessibility violations', async ({ page }) => {
      await page.goto('/reviews')
      const item = page.getByRole('article').filter({ hasText: DISPUTE_SUMMARY })
      await item.getByRole('button', { name: 'Reject dispute' }).click()
      await expect(item.getByRole('button', { name: 'Confirm reject' })).toBeVisible()
      await check(page)
    })

    test('/reports/[id] edit form and remove confirm have no serious accessibility violations', async ({ page }) => {
      await page.goto(`/reports/${reportId}`)
      await expect(page.getByLabel('Summary')).toHaveValue(PENDING_SUMMARY)
      await check(page)
      await page.getByRole('button', { name: 'Remove…' }).click()
      await expect(page.getByRole('button', { name: 'Confirm remove' })).toBeVisible()
      await check(page)
    })
  })
}
