import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import path from 'node:path'

function devPassword(): string {
  const env = readFileSync(path.resolve(process.cwd(), '../aywait.ph-backend/.env'), 'utf8')
  const m = env.match(/^DEV_USER_PASSWORD=(.*)$/m)
  if (!m) throw new Error('DEV_USER_PASSWORD not found in backend .env')
  return m[1].trim().replace(/^["']|["']$/g, '')
}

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
  { url: '/reviews', heading: 'Review requests' },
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
        await check(page)
      })
    }
  })
}
