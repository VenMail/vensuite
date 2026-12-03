import { test, expect } from '@playwright/test';

test('workspace shows a compact file type instead of a raw MIME value', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('venAuthToken', 'test-token');
    localStorage.setItem('app-locale', 'en');
  });
  await page.routeWebSocket(/^wss:\/\/w\.venmail\.io:8443/, socket => socket.onMessage(() => undefined));
  await page.route('**/api/**', route => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, OPTIONS', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const files = [{ id: 'file-123', title: 'Archive', file_name: 'archive.zip', file_type: 'application/x-compressed', is_folder: false }];
    const data = new URL(route.request().url()).pathname.endsWith('/app-files') ? files : [];
    return route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify({ data }) });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const item = page.locator('#fileItem-file-123');
  await expect(item).toBeVisible({ timeout: 30000 });
  await expect(item.getByText('ZIP', { exact: true })).toBeVisible();
  await expect(item.getByText('APPLICATION/X-COMPRESSED')).toHaveCount(0);
});
