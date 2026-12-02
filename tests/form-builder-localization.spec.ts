import { test, expect } from '@playwright/test'

test('the form builder and question picker use the selected language', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear()
    localStorage.setItem('venAuthToken', 'test-token')
    localStorage.setItem('app-locale', 'fr')
  })
  await page.routeWebSocket(/^wss:\/\/w\.venmail\.io:8443/, socket => socket.onMessage(() => undefined))
  await page.route('**/api/**', async route => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'access-control-allow-headers': '*' }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (route.request().method() === 'DELETE') return route.fulfill({ status: 500, headers: cors, contentType: 'application/json', body: '{}' })
    const form = { id: '123', title: 'Feedback', status: 'draft', settings: { layout_mode: 'focus' }, pages: [{ id: 'p1', title: 'Page 1', position: 1, questions: [{ id: 'q1', page_id: 'p1', type: 'short', question: 'Votre nom', position: 0, required: true }] }] }
    return route.fulfill({ headers: cors, contentType: 'application/json', body: JSON.stringify({ data: new URL(route.request().url()).pathname.endsWith('/app-forms/123') ? form : [] }) })
  })
  await page.goto('/forms/123/edit', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.block-item-new input[type="text"]').first()).toHaveValue('Votre nom', { timeout: 30000 })
  await page.getByRole('button', { name: 'Ajouter une question', exact: true }).click()
  const picker = page.getByRole('dialog', { name: 'Ajouter une question' })
  await expect(picker).toBeVisible()
  await picker.getByRole('searchbox', { name: 'Rechercher des types de questions' }).fill('cases à cocher')
  await expect(picker.getByRole('button', { name: 'Cases à cocher' })).toBeVisible()
  await expect(picker.getByRole('button', { name: 'Texte court' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.getByTitle('Plus d’options').first().click()
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click()
  const deletion = page.getByRole('dialog', { name: 'Supprimer le formulaire ?' })
  await expect(deletion).toBeVisible()
  await deletion.getByRole('button', { name: 'Supprimer', exact: true }).click()
  await expect(page.getByText('Impossible de supprimer le formulaire.')).toBeVisible()
})
