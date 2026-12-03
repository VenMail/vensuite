import { test, expect } from '@playwright/test';
import { labeledSigningPdfBytes } from './fixtures/pdfFixtures';

test('entered and completed signing fields do not paint opaque boxes over the PDF', async ({ page }) => {
  const documentUrl = 'http://localhost:8000/api/signing/editor/request-1/document';
  const cors = { 'access-control-allow-origin': '*' };
  const field = (id: string, type: string, y: number, extra = {}) => ({
    id, type, pageIndex: 0, x: 10, y, width: 30, height: 6,
    signerEmail: 'alice@example.test', required: true, ...extra,
  });
  await page.addInitScript(() => localStorage.setItem('app-locale', 'en'));
  await page.route('**/api/signing/editor/request-1/document', route => route.fulfill({
    status: 200, headers: cors, contentType: 'application/pdf', body: labeledSigningPdfBytes(),
  }));
  await page.route('**/api/signing/session/token-1', route => route.fulfill({
    status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({
      token: 'token-1', signerEmail: 'alice@example.test', signerName: 'Alice',
      signingRequestId: 'request-1', documentUrl, documentName: 'Agreement.pdf', pageCount: 1,
      fields: [field('name', 'text', 20), field('date', 'date', 30), field('signature', 'signature', 40)],
      completedFields: [field('prior', 'text', 60, { signerEmail: 'bob@example.test', value: 'Bob' })],
    }),
  }));
  await page.goto('/signing/sign/token-1', { waitUntil: 'domcontentloaded' });
  const name = page.locator('[data-signing-field-id="name"] input');
  await name.fill('Alice');
  await expect(name).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(page.locator('[data-signing-field-id="date"] input')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const prior = page.getByLabel(/completed by bob@example.test/i);
  await expect(prior).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.locator('[data-signing-field-id="signature"] button').click();
  const canvas = page.locator('canvas').last();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + 25, box!.y + 25);
  await page.mouse.down();
  await page.mouse.move(box!.x + 100, box!.y + 75, { steps: 8 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Apply Signature' }).click();
  const signature = page.locator('[data-signing-field-id="signature"] button');
  await expect(signature).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const cornerAlpha = await signature.locator('img').evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, 1, 1).data[3];
  });
  expect(cornerAlpha).toBe(0);
  await signature.focus();
  await expect(signature).toBeFocused();
});
