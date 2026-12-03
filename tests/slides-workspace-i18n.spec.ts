import { test, expect } from '@playwright/test'

test.setTimeout(120000)

test('slide workspace and template details follow language changes', async ({ page }) => {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('venAuthToken', 'test-token'); localStorage.setItem('app-locale', 'en') })
  await page.route('**/api/**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: [] }) }))
  await page.goto('/slides', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Professional Deck', { exact: true }).first()).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.getByText('Presentación profesional', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Una presentación empresarial cuidada', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Todas las presentaciones', { exact: true }).first()).toBeAttached()
  await expect(page.getByRole('button', { name: 'Actualizar presentaciones' })).toBeVisible()
})

test('spreadsheet template gallery follows language changes', async ({ page }) => {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('venAuthToken', 'test-token'); localStorage.setItem('app-locale', 'es') })
  await page.route('**/api/**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: [] }) }))
  await page.goto('/sheets', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Presupuesto mensual', { exact: true }).first()).toBeVisible({ timeout: 30000 })
  await expect(page.getByText('Ingresos, gastos y ahorros', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar idioma' }).click()
  await page.getByRole('button', { name: 'Français' }).click()
  await expect(page.getByText('Budget mensuel', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Revenus, dépenses, épargne', { exact: true }).first()).toBeVisible()
})
