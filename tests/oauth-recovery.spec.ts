import { expect, test } from '@playwright/test';

test('shows a localized recovery message when callback credentials are missing', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('app-locale', 'es'));
  await page.goto('/oauth/callback');
  await expect(page.getByRole('alert')).toHaveText('No se encontró ningún código de autenticación ni sesión. Vuelve a iniciar sesión.');
  await expect(page.getByRole('button', { name: /inicio de sesión/i })).toBeVisible();
});

test('shows a localized recovery message when authentication cannot connect', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('app-locale', 'de'));
  await page.route('**/api/v1/login', route => route.abort());
  await page.goto('/oauth/callback?code=test');
  await expect(page.getByRole('alert')).toHaveText('Der Authentifizierungsdienst ist nicht erreichbar. Bitte versuchen Sie es erneut.');
});
