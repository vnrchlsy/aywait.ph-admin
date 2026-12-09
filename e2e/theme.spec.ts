import { test, expect } from '@playwright/test'

test('day palette', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/login')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(242, 239, 230)')
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(17, 17, 17)')
})

test('night palette follows the system', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/login')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(21, 23, 26)')
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(242, 239, 230)')
})

test('body uses Archivo', async ({ page }) => {
  await page.goto('/login')
  const family = await page.locator('body').evaluate((el) => getComputedStyle(el).fontFamily)
  expect(family.toLowerCase()).toContain('archivo')
})
