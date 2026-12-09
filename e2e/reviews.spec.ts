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
const headers = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' }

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

async function rest(request: APIRequestContext, p: string) {
  return (await (await request.get(`${SUPABASE_URL}/rest/v1/${p}`, { headers })).json()) as Record<string, unknown>[]
}

async function insertRequest(request: APIRequestContext, body: Record<string, unknown>) {
  const res = await request.post(`${SUPABASE_URL}/rest/v1/review_requests`, {
    headers: { ...headers, Prefer: 'return=representation' },
    data: body,
  })
  expect(res.ok()).toBe(true)
  return ((await res.json()) as { id: string }[])[0].id
}

test('moderator resolves review requests as Removed and Kept', async ({ page, request }) => {
  const [report] = await rest(request, 'reports?plate=eq.XYZ5678&status=eq.published&select=id')
  expect(await publicHtml(request, 'XYZ5678')).not.toContain('No reports for this plate yet')

  const removeId = await insertRequest(request, {
    plate: 'XYZ5678',
    report_id: report.id,
    reason: 'wrong_plate',
    message: 'This is not my plate, please check.',
    contact_email: 'owner-one@example.com',
  })
  const keepId = await insertRequest(request, {
    plate: 'XYZ5678',
    reason: 'other',
    message: 'No linked report on this one.',
    contact_email: 'owner-two@example.com',
  })

  await signIn(page, 'admin@aywait.test')
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
  await page.goto('/reviews')
  await expect(page.getByRole('heading', { name: 'Review requests', level: 1 })).toBeVisible()
  const items = page.getByRole('article')
  await expect(items).toHaveCount(2)

  const first = items.filter({ hasText: 'This is not my plate' })
  await expect(first.getByRole('link', { name: 'XYZ5678', exact: true })).toHaveAttribute('href', `${PUBLIC_SITE}/plate/XYZ5678`)
  await expect(first).not.toContainText('Report is for')
  await expect(first.getByRole('link', { name: 'owner-one@example.com' })).toHaveAttribute('href', 'mailto:owner-one@example.com')
  await expect(first).toContainText('Wrong plate')

  // Remove with a note
  await first.getByLabel('Note').fill('Plate was misread')
  await first.getByRole('button', { name: 'Remove' }).click()
  await expect(first).toHaveCount(0)
  await expect(items).toHaveCount(1)
  await expect(items.filter({ hasText: 'This is not my plate' })).toHaveCount(0)

  expect(await publicHtml(request, 'XYZ5678')).toContain('No reports for this plate yet')
  const [req] = await rest(request, `review_requests?id=eq.${removeId}&select=status,resolved_by,resolved_at,admin_note`)
  expect(req.status).toBe('removed')
  expect(req.resolved_by).not.toBeNull()
  expect(req.resolved_at).not.toBeNull()
  expect(req.admin_note).toBe('Plate was misread')
  const [rep] = await rest(request, `reports?id=eq.${report.id}&select=status,admin_note,reviewed_by`)
  expect(rep.status).toBe('removed')
  expect(rep.admin_note).toBe('Plate was misread')
  expect(rep.reviewed_by).not.toBeNull()

  // Keep the request without a linked report: nothing else changes
  const second = items.filter({ hasText: 'No linked report on this one.' })
  await expect(second.getByRole('link', { name: 'Find reports for XYZ5678' })).toHaveAttribute('href', '/reports?plate=XYZ5678')
  await second.getByRole('button', { name: 'Keep' }).click()
  await expect(second).toHaveCount(0)
  await expect(page.getByText('No open review requests')).toBeVisible()
  const [kept] = await rest(request, `review_requests?id=eq.${keepId}&select=status,resolved_by,resolved_at`)
  expect(kept.status).toBe('kept')
  expect(kept.resolved_by).not.toBeNull()
  expect(kept.resolved_at).not.toBeNull()
  const reports = await rest(request, 'reports?plate=eq.XYZ5678&select=status')
  expect(reports.map((r) => r.status)).toEqual(['removed'])
})

test('request shows its own plate and warns when the linked report is for another plate', async ({ page, request }) => {
  const [report] = await rest(request, 'reports?plate=eq.XYZ5678&select=id')
  await insertRequest(request, {
    plate: 'MIS123',
    report_id: report.id,
    reason: 'false_report',
    message: 'Linked report is for a different plate.',
    contact_email: 'owner-three@example.com',
  })

  await signIn(page, 'admin@aywait.test')
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
  await page.goto('/reviews')
  const item = page.getByRole('article').filter({ hasText: 'Linked report is for a different plate.' })
  await expect(item.getByRole('link', { name: 'MIS123', exact: true })).toHaveAttribute('href', `${PUBLIC_SITE}/plate/MIS123`)
  await expect(item).toContainText('Report is for XYZ 5678')
  await expect(item).toContainText('The report is false')

  await item.getByRole('button', { name: 'Keep' }).click()
  await expect(item).toHaveCount(0)
})
