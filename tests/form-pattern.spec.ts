import { test, expect } from '@playwright/test'

const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': '*' }

test('guest input uses a saved custom pattern before advancing', async ({ page }) => {
  let posted = 0
  await page.route('**/api/**', async route => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const path = new URL(req.url()).pathname
    if (path.endsWith('/forms/pattern') && req.method() === 'GET') return route.fulfill({ status: 200, headers, json: { data: {
      id: '42', title: 'Pattern form', slug: 'pattern', settings: { layout_mode: 'focus', welcome_screen: { enabled: false }, save_partial_responses: false },
      pages: [{ id: 'p1', title: 'Page 1', questions: [{ id: '1', type: 'short', question: 'Reference', required: true, position: 0, validation: { inputType: 'text', pattern: '^AB-[0-9]{3}$' } }] }],
    } } })
    if (path.endsWith('/forms/pattern/responses') && req.method() === 'POST') { posted++; return route.fulfill({ status: 201, headers, json: { data: { response: { id: 12 }, next: { type: 'submit' } } } }) }
    if (path.endsWith('/forms/pattern/responses/12/submit')) return route.fulfill({ status: 200, headers, json: { data: { id: 12, status: 'submitted' } } })
    return route.fulfill({ status: 200, headers, json: { data: [] } })
  })
  await page.goto('/f/pattern')
  const field = page.getByRole('textbox', { name: /Reference/ })
  await expect(field).toBeVisible({ timeout: 30000 })
  await field.fill('wrong')
  await page.getByRole('button', { name: 'Submit form' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(posted).toBe(0)
  await field.fill('AB-123')
  await page.getByRole('button', { name: 'Submit form' }).click()
  await expect.poll(() => posted).toBe(1)
})

test('invalid and adversarial expressions fail safely', async ({ page }) => {
  await page.goto('/f/pattern')
  const results = await page.evaluate(async () => {
    const module = await import(/* @vite-ignore */ '/src/utils/safeFormPattern.ts')
    const answers = await import(/* @vite-ignore */ '/src/utils/formAnswerValidation.ts')
    return [
      module.matchFormPattern('abc', 'xxabcxx'),
      module.matchFormPattern('^abc$', 'xxabcxx'),
      module.matchFormPattern('(?=a)', 'a'),
      module.matchFormPattern('(?<word>a)', 'a'),
      module.matchFormPattern('(?i)^hello$', 'HELLO'),
      module.matchFormPattern('^مرحبا$', 'مرحبا'),
      module.matchFormPattern('(', 'a'),
      module.matchFormPattern('(a+)+$', 'a'.repeat(5000) + '!'),
      module.matchFormPattern('a', 'a'.repeat(10001)),
      module.isValidFormPattern('a'.repeat(513)),
      Boolean(answers.getAnswerError({ type: 'short', required: true, validation: { inputType: 'text', regex: '^ok$' } }, 'bad')),
      answers.getAnswerError({ type: 'short', required: true, validation: { inputType: 'text', regex: '^ok$' } }, 'ok'),
      Boolean(answers.getAnswerError({ type: 'number', required: true, validation: { inputType: 'numeric', regex: '^42$' } }, 41)),
    ]
  })
  expect(results).toEqual(['match', 'mismatch', 'invalid', 'invalid', 'match', 'match', 'invalid', 'mismatch', 'too_long', false, true, '', true])
})

test('server validation errors use the selected guest language', async ({ page }) => {
  await page.route('**/api/**', async route => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const path = new URL(req.url()).pathname
    if (path.endsWith('/forms/pattern') && req.method() === 'GET') return route.fulfill({ status: 200, headers, json: { data: {
      id: '42', title: 'Pattern form', slug: 'pattern', settings: { layout_mode: 'focus', welcome_screen: { enabled: false }, save_partial_responses: false },
      pages: [{ id: 'p1', title: 'Page 1', questions: [{ id: '1', type: 'short', question: 'Reference', required: true, position: 0 }] }],
    } } })
    if (path.endsWith('/forms/pattern/responses') && req.method() === 'POST') return route.fulfill({ status: 422, headers, json: { message: 'English server error', errors: { form_pattern_invalid: ['English server error'] } } })
    return route.fulfill({ status: 200, headers, json: { data: [] } })
  })
  await page.goto('/f/pattern')
  await page.getByLabel('Language').selectOption('fr')
  await page.getByRole('textbox', { name: /Reference/ }).fill('hello')
  await page.getByRole('button', { name: 'Envoyer le formulaire' }).click()
  await expect(page.getByText('Cette question contient un modèle de validation incorrect ou non pris en charge.')).toBeVisible()
})
