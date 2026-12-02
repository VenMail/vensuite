import { test, expect } from '@playwright/test';

test('language menu stays visible above the forms toolbar and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.addInitScript(() => {
    localStorage.setItem('venAuthToken', 'test-token');
    localStorage.setItem('app-locale', 'en');
  });
  await page.routeWebSocket(/^wss:\/\/w\.venmail\.io:8443/, socket => socket.onMessage(() => undefined));
  await page.route('**/api/**', route => route.fulfill({
    status: route.request().method() === 'OPTIONS' ? 204 : 200,
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, OPTIONS', 'access-control-allow-headers': '*' },
    contentType: 'application/json', body: JSON.stringify({ data: [] }),
  }));
  await page.goto('/forms', { waitUntil: 'domcontentloaded' });
  const switcher = page.getByRole('button', { name: 'Change language' });
  await switcher.click();
  const spanish = page.getByRole('button', { name: 'Español', exact: true });
  await expect(spanish).toBeVisible();
  await spanish.scrollIntoViewIfNeeded();
  const isTopmost = await spanish.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
  });
  expect(isTopmost).toBe(true);
  await page.keyboard.press('Escape');
  await expect(spanish).toHaveCount(0);
  await expect(switcher).toBeFocused();
});
