import { test, expect, type Route } from '@playwright/test';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS', 'access-control-allow-headers': '*' };

test('response charts summarize submitted answers independent of table pagination', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => { localStorage.setItem('venAuthToken', 'test-token'); localStorage.setItem('app-locale', 'en'); });
  await page.route('**/api/**', async (route: Route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = new URL(request.url());
    let payload: unknown = { data: [] };
    if (url.pathname.endsWith('/app-forms/123')) {
      payload = { data: { id: '123', title: 'Customer feedback', pages: [{ id: '1', title: 'Questions', questions: [{ id: '10', type: 'radio', question: 'How was your experience?', options: [{ value: 'great', label: 'Great' }, { value: 'okay', label: 'Okay' }] }] }] } };
    } else if (url.pathname.endsWith('/app-forms/123/responses')) {
      payload = url.searchParams.has('analytics')
        ? { data: { submitted_responses: 30, questions: { '10': { answered: 30, buckets: [{ value: 'great', count: 25 }, { value: 'okay', count: 5 }], other: 0 } } } }
        : { data: [{ id: 1, status: 'submitted' }], meta: { current_page: 1, per_page: Number(url.searchParams.get('per_page') || 25), total: 30 } };
    }
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(payload) });
  });
  await page.goto('/forms/123/responses', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Customer feedback' })).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole('heading', { name: 'Response analysis' })).toBeVisible();
  const chart = page.getByRole('list', { name: 'Results for How was your experience?' });
  await expect(chart).toContainText('Great');
  await expect(chart).toContainText('25');
  await expect(chart).toContainText('83%');
  await expect(page.getByText('30 responses answered')).toBeVisible();
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  const root = page.locator('#response-analysis-title');
  await root.scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/workspace/scratch/ui-review/form-analytics-mobile.png', fullPage: true });
});
