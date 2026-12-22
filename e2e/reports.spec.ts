import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { mailsTo, publicSummaries, serviceRows, serviceHeaders, SUPABASE_URL } from './rest'

function readEnv(file: string, key: string): string {
  const env = readFileSync(path.resolve(process.cwd(), file), 'utf8')
  const m = env.match(new RegExp(`^${key}=(.*)$`, 'm'))
  if (!m) throw new Error(`${key} not found in ${file}`)
  return m[1].trim().replace(/^["']|["']$/g, '')
}

async function signIn(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(readEnv('../aywait.ph-backend/.env', 'DEV_USER_PASSWORD'))
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('moderator searches, edits and removes reports for ABC1234', async ({ page, request }) => {
  await signIn(page, 'admin@aywait.test')
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
  await page.goto('/reports')
  await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible()

  // Empty search lists everything (6 fixtures), with status chips
  await expect(page.getByTestId('report-row').first()).toBeVisible()
  expect(await page.getByTestId('report-row').count()).toBeGreaterThanOrEqual(6)
  await expect(page.locator('[data-status="verified"]').first()).toBeVisible()

  // Search normalizes the plate
  await page.getByLabel('Search by plate').fill('abc 1234')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page).toHaveURL(/plate=abc(\+|%20)1234/)
  const rows = page.getByTestId('report-row')
  await expect(rows).toHaveCount(3)
  await expect(rows.locator('[data-status="verified"]')).toHaveCount(3)
  await expect(rows.first().locator('[data-status="verified"]')).toHaveText(/VERIFIED/)
  await expect(rows.first()).toContainText('ABC 1234')
  await expect(rows.first()).toContainText('Move It')

  // Edit one report's summary (a public post: source fields are editable)
  const newSummary = 'Edited by a moderator: repeated unwanted messages after the trip.'
  await rows.filter({ hasText: 'Repeated unwanted messages' }).click()
  await expect(page.getByRole('heading', { name: 'Report', exact: true })).toBeVisible()
  await expect(page.getByLabel('Post link')).toHaveValue(/tiktok\.com/)
  await page.getByLabel('Summary').fill(newSummary)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('status')).toHaveText('Saved.')
  await expect.poll(() => publicSummaries(request, 'ABC1234')).toContain(newSummary)

  // Validation error keeps the form
  await page.getByRole('textbox', { name: 'Plate', exact: true }).fill('')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Enter a valid plate number')).toBeVisible()

  // Remove the verified-booking report: no source fields are offered; removal is a deliberate two-step
  await page.goto('/reports?plate=ABC1234')
  await expect(rows).toHaveCount(3)
  await rows.filter({ hasText: 'Driver left the booked route' }).click()
  await expect(page.getByLabel('Summary')).toHaveValue(/Driver left the booked route/)
  await expect(page.getByLabel('Post link')).toHaveCount(0)
  const reportId = page.url().split('/').pop()!
  // An open dispute on this report must be closed by the removal, as upheld, with the outcome email.
  const disputer = `a1-remove-${Date.now()}@dispute.test`
  const seed = await fetch(`${SUPABASE_URL}/rest/v1/review_requests`, {
    method: 'POST',
    headers: { ...serviceHeaders, Prefer: 'return=representation' },
    body: JSON.stringify({ plate: 'ABC1234', report_id: reportId, reason: 'wrong_plate', contact_email: disputer }),
  })
  expect(seed.ok, await seed.clone().text()).toBe(true)
  const [{ id: disputeId }] = (await seed.json()) as { id: string }[]
  await page.getByRole('button', { name: 'Remove…' }).click()
  await expect(page.getByText('Any open dispute on it is closed as upheld')).toBeVisible()
  await page.getByLabel('Note (the reporter may see this)').fill('Duplicate of another report')
  await page.getByRole('button', { name: 'Confirm remove' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Removed' })).toHaveText('Removed. The open dispute was closed as upheld. Outcome email sent.')
  await expect(page.getByText('Admin note: Duplicate of another report')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove…' })).toHaveCount(0)

  await expect.poll(async () => (await publicSummaries(request, 'ABC1234')).length).toBe(2)
  expect((await publicSummaries(request, 'ABC1234')).join()).not.toContain('Driver left the booked route')
  const [removedReport] = await serviceRows(request, `reports?id=eq.${reportId}&select=status,contested_at,admin_note`)
  expect(removedReport).toMatchObject({ status: 'archived', contested_at: null, admin_note: 'Duplicate of another report' })
  const [dispute] = await serviceRows(request, `review_requests?id=eq.${disputeId}&select=status`)
  expect(dispute.status).toBe('removed')
  await expect.poll(async () => (await mailsTo(request, disputer)).length).toBe(1)
  const [mail] = await mailsTo(request, disputer)
  expect(mail.subject).toBe('Your AyWait dispute about ABC 1234')
  expect(mail.text).toContain('the report has been removed')
  expect(mail.text).not.toContain('Duplicate of another report')

  // Archived report stays listed, with its chip
  await page.goto('/reports?plate=ABC1234')
  await expect(rows).toHaveCount(3)
  await expect(rows.locator('[data-status="archived"]')).toHaveCount(1)
  await expect(rows.locator('[data-status="archived"]')).toHaveText(/ARCHIVED/)

  // Unknown ids 404
  const res = await page.goto('/reports/00000000-0000-0000-0000-000000000000')
  await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible()
  expect(res?.status()).toBeLessThan(500)
})

test('status filter lists only the chosen status', async ({ page, request }) => {
  const [{ id: submitted_by }] = (await serviceRows(request, 'profiles?select=id&role=eq.passenger&limit=1')) as { id: string }[]
  const ins = await fetch(`${SUPABASE_URL}/rest/v1/reports`, {
    method: 'POST',
    headers: { ...serviceHeaders, Prefer: 'return=minimal' },
    body: JSON.stringify({
      plate: 'CNT9999',
      plate_display: 'CNT 9999',
      platform: 'grab',
      incident_date: '2026-12-01',
      categories: ['overcharging'],
      summary: 'Seeded contested report for the status filter.',
      status: 'contested',
      contested_at: '2026-12-09T16:30:00Z',
      source_type: 'verified_booking',
      evidence_path: `${submitted_by}/contested.png`,
      submitted_by,
    }),
  })
  expect(ins.ok, await ins.clone().text()).toBe(true)

  await signIn(page, 'admin@aywait.test')
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
  await page.goto('/reports?status=contested')
  const rows = page.getByTestId('report-row')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('CNT 9999')
  await expect(rows.locator('[data-status="contested"]')).toHaveText(/CONTESTED/)
  await expect(rows.first().getByTestId('hidden-since')).toHaveText(/^Hidden since Dec 10, 2026, 12:30\sAM$/)
  await expect(page.getByRole('link', { name: 'contested', exact: true })).toHaveAttribute('aria-current', 'page')

  await page.getByRole('link', { name: 'pending', exact: true }).click()
  await expect(page).toHaveURL(/status=pending/)
  await expect(rows.locator('[data-status]:not([data-status="pending"])')).toHaveCount(0)
  await expect(page.getByTestId('hidden-since')).toHaveCount(0) // only contested reports say it

  // The detail page says how long the report has been hidden.
  await page.goto('/reports?status=contested')
  await rows.first().click()
  await expect(page.getByRole('heading', { name: 'Report', exact: true })).toBeVisible()
  await expect(page.getByTestId('hidden-since')).toHaveText(/^Hidden since Dec 10, 2026, 12:30\sAM$/)

  await fetch(`${SUPABASE_URL}/rest/v1/reports?plate=eq.CNT9999`, { method: 'DELETE', headers: serviceHeaders })
})
