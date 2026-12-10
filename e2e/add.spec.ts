import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'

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

test('moderator adds a report from a public TikTok post', async ({ page, request }) => {
  const postUrl = 'https://www.tiktok.com/@rider/video/7123456789'
  await signIn(page, 'admin@aywait.test')
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
  await page.goto('/add')
  await expect(page.getByRole('heading', { name: 'Add from post' })).toBeVisible()

  // Validation error keeps the form
  await page.getByRole('button', { name: 'Add report' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.getByLabel('Source site').selectOption('tiktok')
  await page.getByLabel('Post link').fill(`  ${postUrl}  `)
  await page.getByLabel('Plate').fill('lmn-456')
  await page.getByLabel('App').selectOption({ label: 'Green GSM' })
  await page.getByLabel('Date', { exact: true }).fill('2026-01-15')
  await page.getByLabel('Area').fill('Makati')
  await page.getByLabel('Harassment').check()
  await page.getByLabel('Summary').fill('Rider posted that the driver harassed them during the trip.')
  await page.getByRole('button', { name: 'Add report' }).click()

  const link = page.getByRole('link', { name: 'View plate' })
  await expect(link).toBeVisible()
  await expect(link).toHaveAttribute('href', 'http://localhost:3000/plate/LMN456')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', /noopener/)

  // Form reset, source site kept
  await expect(page.getByLabel('Plate')).toHaveValue('')
  await expect(page.getByLabel('Post link')).toHaveValue('')
  await expect(page.getByLabel('Source site')).toHaveValue('tiktok')

  await expect
    .poll(async () => {
      const html = (await request.get('http://localhost:3000/plate/LMN456')).text()
      return (await html).replaceAll('<!-- -->', '')
    })
    .toContain('From a public post')
  const html = (await (await request.get('http://localhost:3000/plate/LMN456')).text()).replaceAll('<!-- -->', '')
  expect(html).toContain(postUrl)
  expect(html).toContain('>Green GSM<')
})
