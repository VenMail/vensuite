import { test, expect } from '@playwright/test';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': '*' };
const request = (id: string, status: string) => ({ id, document_name: `Contract ${id}`, status, signers: [{name:'Sam',email:'sam@example.test',status:'pending'}], field_count: 2, can_finalize: true, editor_url: `http://localhost:5173/signing/editor/${id}?token=test-editor-token`, created_at:'2026-11-01T00:00:00Z', signed_document_url:null });

test('upload dialog exposes the document picker and self-sign switch to keyboard users', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => { localStorage.setItem('venAuthToken', 'market-token'); localStorage.setItem('app-locale', 'en'); });
  await page.route('**/api/**', route => route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: [], stats: { total: 0, draft: 0, pending: 0, completed: 0 }, meta: { current_page: 1, per_page: 20, total: 0, last_page: 1 } }) }));
  await page.goto('/signing/documents');
  await page.getByRole('button', { name: /upload document/i }).first().click();
  const picker = page.getByRole('button', { name: /select a pdf or docx/i });
  await picker.focus();
  await expect(picker).toBeFocused();
  const selfSign = page.getByRole('switch', { name: 'Sign Myself' });
  await expect(selfSign).toHaveAttribute('aria-checked', 'false');
  await selfSign.focus();
  await page.keyboard.press('Space');
  await expect(selfSign).toHaveAttribute('aria-checked', 'true');
});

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

test('shows truthful evidence and warns when the stored document differs', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('venAuthToken', 'market-token'); localStorage.setItem('app-locale', 'en'); });
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.endsWith('/suite/signing-requests/signed/evidence')) {
      expect(route.request().headers().authorization).toBe('Bearer market-token');
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({
        events: [{ event_type: 'signer_completed', actor_email: 'sam@example.test', occurred_at: '2026-11-01T12:00:00Z' }],
        artifact: { source_sha256: 'a'.repeat(64), final_sha256: 'b'.repeat(64), manifest_json: JSON.stringify({ signers: [{ declared_name: 'Sam', email: 'sam@example.test' }] }), proof_json: null },
        stored_file_matches_record: false,
      }) });
    }
    const data = url.pathname.endsWith('/suite/signing-requests') ? { data: [request('signed','completed')], stats: { total:1,draft:0,pending:0,completed:1 }, meta: { current_page:1,per_page:20,total:1,last_page:1 } } : { data:[] };
    return route.fulfill({ status:200, headers:cors, contentType:'application/json', body:JSON.stringify(data) });
  });
  await page.goto('/signing/documents', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name:'Signing evidence' }).click({ timeout:30000 });
  const dialog = page.getByRole('dialog', { name:'Signing evidence' });
  await expect(dialog.getByText('Signing completed')).toBeVisible();
  await expect(dialog.getByText('Sam · sam@example.test')).toBeVisible();
  await expect(dialog.getByRole('alert')).toContainText('does not match');
  await expect(dialog.getByText('Cryptographic proof unavailable')).toBeVisible();
  await expect(dialog.getByText(/Authentication: email link/)).toBeVisible();
  await expect(dialog.getByRole('button', { name:'Download evidence report' })).toHaveCount(0);
});

test('opens the authenticated printable evidence report', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('venAuthToken', 'market-token'); localStorage.setItem('app-locale', 'en'); });
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.endsWith('/suite/signing-requests/signed/evidence/print')) {
      expect(route.request().headers().authorization).toBe('Bearer market-token');
      return route.fulfill({ status: 200, headers: cors, contentType: 'text/html', body: '<!doctype html><html><body><h1>Printable evidence</h1></body></html>' });
    }
    if (url.pathname.endsWith('/suite/signing-requests/signed/evidence')) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ events: [], artifact: { source_sha256: 'a'.repeat(64), final_sha256: 'b'.repeat(64), manifest_json: '{}', proof_json: null }, stored_file_matches_record: true }) });
    const data = url.pathname.endsWith('/suite/signing-requests') ? { data: [request('signed','completed')], stats: { total:1,draft:0,pending:0,completed:1 }, meta: { current_page:1,per_page:20,total:1,last_page:1 } } : { data:[] };
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(data) });
  });
  await page.goto('/signing/documents', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Signing evidence' }).click({ timeout:30000 });
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Open printable report' }).click();
  const popup = await popupPromise;
  await expect(popup.getByRole('heading', { name: 'Printable evidence' })).toBeVisible();
});
