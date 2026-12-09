import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'

function devPassword(): string {
  const env = readFileSync(path.resolve(process.cwd(), '../aywait.ph-backend/.env'), 'utf8')
  const m = env.match(/^DEV_USER_PASSWORD=(.*)$/m)
  if (!m) throw new Error('DEV_USER_PASSWORD not found in backend .env')
  return m[1].trim().replace(/^["']|["']$/g, '')
}

async function signIn(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(devPassword())
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('signed out visitors are sent to /login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
})

test('a passenger sees No access', async ({ page }) => {
  await signIn(page, 'passenger@aywait.test')
  await expect(page.getByRole('heading', { name: 'No access' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Admin' })).toHaveCount(0)
  for (const name of ['Queue', 'Add from post', 'Reports', 'Review requests']) {
    await expect(page.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveCount(0)
  }
  await expect(page.getByRole('heading', { name: 'Queue' })).toHaveCount(0)
  const html = await page.content()
  expect(html).not.toContain('Add from post')
  expect(html).not.toContain('Review requests')
  expect(html).not.toMatch(/<h1[^>]*>\s*Queue/)
})

test('an admin sees the nav and the queue', async ({ page }) => {
  await signIn(page, 'admin@aywait.test')
  const nav = page.getByRole('navigation', { name: 'Admin' })
  await expect(nav.getByRole('link', { name: /^Queue/ })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Add from post' })).toBeVisible()
  await expect(nav.getByRole('link', { name: /^Reports/ })).toBeVisible()
  await expect(nav.getByRole('link', { name: /^Review requests/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
})
