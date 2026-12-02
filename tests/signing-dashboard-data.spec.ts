import { test, expect } from '@playwright/test';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': '*' };
const request = (id: string, status: string) => ({ id, document_name: `Contract ${id}`, status, signers: [{name:'Sam',email:'sam@example.test',status:'pending'}], field_count: 2, can_finalize: true, editor_url: `http://localhost:5173/signing/editor/${id}?token=test-editor-token`, created_at:'2026-11-01T00:00:00Z', signed_document_url:null });

test('loads the market-authenticated dashboard, global stats, pages and a protected editor link', async ({ page }) => {
  const calls: string[] = [];
  await page.addInitScript(() => { localStorage.setItem('venAuthToken', 'market-token'); localStorage.setItem('app-locale', 'en'); });
  await page.routeWebSocket(/^wss:\/\/w\.venmail\.io:8443/, socket => socket.onMessage(() => undefined));
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/suite/signing-requests')) {
      expect(route.request().headers().authorization).toBe('Bearer market-token');
      calls.push(url.search);
      const filter = url.searchParams.get('filter');
      const p = Number(url.searchParams.get('page') || '1');
      const items = filter === 'signed' ? [request('signed', 'completed')] : p === 2 ? [request('second', 'pending')] : [request('draft', 'draft')];
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data:items, stats:{total:22,draft:20,pending:1,completed:1}, meta:{current_page:p,per_page:20,total:22,last_page:filter === 'signed'?1:2} }) });
    }
    return route.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify({data:[]})});
  });
  await page.goto('/signing/documents', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Contract draft')).toBeVisible({timeout:30000});
  await expect(page.getByText('22', {exact:true})).toBeVisible();
  await expect(page.getByText('Fields: 2')).toBeVisible();
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button',{name:'Edit Fields'}).click()]);
  await expect(popup).toHaveURL(/\/signing\/editor\/draft\?token=test-editor-token/);
  await popup.close();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await expect(page.getByText('Contract second')).toBeVisible();
  await page.getByRole('button',{name:'Signed',exact:true}).click();
  await expect(page.getByText('Contract signed')).toBeVisible();
  expect(calls.some(value => value.includes('page=2'))).toBe(true);
  expect(calls.some(value => value.includes('filter=signed'))).toBe(true);
});

test('shows a retry instead of an empty dashboard when the request fails', async ({page}) => {
  await page.addInitScript(() => { localStorage.setItem('venAuthToken', 'market-token'); localStorage.setItem('app-locale', 'en'); });
  await page.route('**/api/**', route => { const failed = new URL(route.request().url()).pathname.endsWith('/suite/signing-requests'); return route.fulfill({status: route.request().method() === 'OPTIONS' ? 204 : failed ? 503 : 200, headers:cors,contentType:'application/json',body:JSON.stringify(failed ? {message:'Unavailable'} : {data:[]})}); });
  await page.goto('/signing/documents',{waitUntil:'domcontentloaded'});
  await expect(page.getByText('Unavailable',{exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByRole('button',{name:/retry|try again/i})).toBeVisible();
});
