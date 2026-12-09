import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'

function readEnv(file: string, key: string): string {
  const env = readFileSync(path.resolve(process.cwd(), file), 'utf8')
  const m = env.match(new RegExp(`^${key}=(.*)$`, 'm'))
  if (!m) throw new Error(`${key} not found in ${file}`)
  return m[1].trim().replace(/^["']|["']$/g, '')
}

const PUBLIC_SITE = 'http://localhost:3000'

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

test('moderator searches, edits and removes reports for ABC1234', async ({ page, request }) => {
  await signIn(page, 'admin@aywait.test')
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
  await page.goto('/reports')
  await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible()

  // Empty search lists everything (6 fixtures), with status chips
  await expect(page.getByTestId('report-row').first()).toBeVisible()
  expect(await page.getByTestId('report-row').count()).toBeGreaterThanOrEqual(6)
  await expect(page.getByTestId('report-row').filter({ hasText: 'published' }).first()).toBeVisible()

  // Search normalizes the plate
  await page.getByLabel('Search by plate').fill('abc 1234')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page).toHaveURL(/plate=abc(\+|%20)1234/)
  const rows = page.getByTestId('report-row')
  await expect(rows).toHaveCount(3)
  await expect(rows.filter({ hasText: 'published' })).toHaveCount(3)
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
  await expect.poll(() => publicHtml(request, 'ABC1234')).toContain(newSummary)

  // Validation error keeps the form
  await page.getByLabel('Summary').fill('')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Describe what happened')).toBeVisible()

  // Remove the verified-booking report: no source fields are offered; removal is a deliberate two-step
  await page.goto('/reports?plate=ABC1234')
  await expect(rows).toHaveCount(3)
  await rows.filter({ hasText: 'Driver left the booked route' }).click()
  await expect(page.getByLabel('Summary')).toHaveValue(/Driver left the booked route/)
  await expect(page.getByLabel('Post link')).toHaveCount(0)
  await page.getByRole('button', { name: 'Remove…' }).click()
  await page.getByLabel('Removal note').fill('Duplicate of another report')
  await page.getByRole('button', { name: 'Confirm remove' }).click()
  await expect(page.getByText('Admin note: Duplicate of another report')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove…' })).toHaveCount(0)

  await expect.poll(() => publicHtml(request, 'ABC1234')).toContain('2 reports')
  expect(await publicHtml(request, 'ABC1234')).not.toContain('Driver left the booked route')

  // Removed report stays listed, with its chip
  await page.goto('/reports?plate=ABC1234')
  await expect(rows).toHaveCount(3)
  await expect(rows.filter({ hasText: 'removed' })).toHaveCount(1)

  // Unknown ids 404
  const res = await page.goto('/reports/00000000-0000-0000-0000-000000000000')
  await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible()
  expect(res?.status()).toBeLessThan(500)
})
