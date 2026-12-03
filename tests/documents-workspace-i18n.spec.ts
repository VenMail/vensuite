import { test, expect } from '@playwright/test'

test('document templates and controls follow language changes', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear()
    localStorage.setItem('venAuthToken', 'test-token')
    localStorage.setItem('app-locale', 'en')
  })
  await page.route('**/api/**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: [] }) }))
  await page.goto('/docs', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Meeting Notes', { exact: true }).first()).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.getByText('Notas de reunión', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Agenda, decisiones y responsables', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Vista de cuadrícula' })).toBeVisible()
})
