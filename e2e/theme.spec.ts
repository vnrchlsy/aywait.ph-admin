import { test, expect } from '@playwright/test'

test('day palette', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/login')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(241, 243, 246)')
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(15, 30, 54)')
})

test('night palette follows the system', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/login')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(15, 23, 42)')
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(226, 232, 240)')
})

test('body uses Archivo', async ({ page }) => {
  await page.goto('/login')
  const family = await page.locator('body').evaluate((el) => getComputedStyle(el).fontFamily)
  expect(family.toLowerCase()).toContain('archivo')
})
