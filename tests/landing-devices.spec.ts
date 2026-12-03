import { test, expect } from '@playwright/test'

test('device showcase switches actual product views and fits mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('app-locale', 'en') })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const showcase = page.locator('.device-showcase')
  const screen = showcase.locator('.laptop-screen img')
  await expect(screen).toHaveAttribute('src', '/landing/forms-workspace.jpg')
  await expect.poll(() => screen.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  await showcase.getByRole('button', { name: 'Signing', exact: true }).click()
  await expect(screen).toHaveAttribute('src', '/landing/signing-workspace.jpg')
  await expect(showcase.getByRole('button', { name: 'Signing', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await showcase.getByRole('button', { name: 'Sheets', exact: true }).click()
  await expect(screen).toHaveAttribute('src', '/landing/sheets-workspace.jpg')
  await showcase.getByRole('button', { name: 'Slides', exact: true }).click()
  await expect(screen).toHaveAttribute('src', '/landing/slides-workspace.jpg')
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('Arabic showcase translates controls and remains within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('app-locale', 'ar') })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('.device-showcase').getByRole('button', { name: 'التوقيع', exact: true })).toBeVisible()
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
})
