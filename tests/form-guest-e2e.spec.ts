import { test, expect, type Page, type Route } from '@playwright/test'
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS', 'access-control-allow-headers': '*' }
const form = (mode = 'focus') => ({
  id: '42', title: 'Share your feedback', description: 'Your perspective helps us improve.', slug: 'feedback',
  settings: { layout_mode: mode, save_partial_responses: false, theme: { primary_color: '#FF5C39', secondary_color: '#BF452B', background_color: '#FFF1EB', background_pattern: 'orbits', button_style: mode === 'classic' ? 'outline' : 'solid', border_radius: '9999px' }, navigation: { show_progress: true, allow_back: true }, header: { enabled: true, logo_url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=', logo_width: 72, alignment: 'left' }, welcome_screen: { enabled: true, button_text: 'Start' }, completion_screen: { enabled: true, title: 'Thank you!', button_text: 'Continue', button_url: 'https://example.com/thanks' } },
  pages: [{ id: 'p1', title: 'Page 1', questions: [
    { id: '1', type: 'email', question: 'Your email', required: true, position: 0 },
    { id: '2', type: 'radio', question: 'How was it?', required: true, position: 1, options: [{ value: 'great', label: 'Great' }, { value: 'okay', label: 'Okay' }] },
  ] }],
})
async function routeApi(page: Page, mode = 'focus') {
  const submissions: any[] = []
  await page.route('**/api/**', async (route: Route) => {
    const req = route.request(); const path = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (path.endsWith('/forms/feedback') && req.method() === 'GET') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: form(mode) }) })
    if (path.endsWith('/forms/feedback/responses') && req.method() === 'POST') { submissions.push(req.postDataJSON()); return route.fulfill({ status: 201, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: { response: { id: 12 }, next: { type: 'submit' } } }) }) }
    if (path.endsWith('/forms/feedback/responses/12/submit') && req.method() === 'POST') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: { id: 12, status: 'submitted' } }) })
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: [] }) })
  })
  return submissions
}
test.setTimeout(90000)

test('guest completes focus form with validation, explicit navigation and a completion link', async ({ page }) => {
  const submissions = await routeApi(page)
  await page.goto('/f/feedback', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Share your feedback' })).toBeVisible({ timeout: 30000 })
  await expect(page.getByAltText('Organization logo')).toBeVisible()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText('Question 1 of 2')).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('An answer is required.')
  await page.getByRole('textbox', { name: /Your email/ }).fill('test@example.com')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
  await page.getByLabel('Great').check()
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
  await page.getByRole('button', { name: 'Submit form' }).click()
  await expect(page.getByRole('heading', { name: 'Thank you!' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', 'https://example.com/thanks')
  expect(submissions).toHaveLength(1)
  expect(submissions[0].answers.map((a: any) => a.value)).toEqual(['test@example.com', 'great'])
})

test('guest language and accessible motion preferences apply without translating authored content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await routeApi(page)
  await page.goto('/f/feedback', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Share your feedback' })).toBeVisible({ timeout: 30000 })
  await page.getByLabel('Language').selectOption('fr')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page.getByRole('heading', { name: 'Share your feedback' })).toBeVisible()
  await page.getByRole('button', { name: 'Démarrer', exact: true }).click()
  await expect(page.getByText('Question 1 sur 2')).toBeVisible()
  await page.getByRole('button', { name: 'Suivant', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Une réponse est obligatoire.')
  await expect(page.locator('.focus-question')).toHaveCSS('animation-name', 'none')
  await page.getByLabel('Langue').selectOption('zh')
  await expect(page.getByText('第 1 题，共 2 题')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveText('请填写此项。')
})

test('classic form remains usable on mobile with a themed outline button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await routeApi(page, 'classic')
  await page.goto('/f/feedback', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Start', exact: true }).click({ timeout: 30000 })
  await expect(page.getByRole('textbox', { name: /Your email/ })).toBeVisible()
  await expect(page.locator('.classic-footer button')).toHaveCSS('border-radius', '9999px')
  await page.getByRole('button', { name: 'Submit form' }).click()
  await expect(page.getByRole('alert').first()).toBeVisible()
  const sizes = await page.locator('.player-host').evaluate(el => ({ width: el.clientWidth, scroll: el.scrollWidth }))
  expect(sizes.scroll).toBe(sizes.width)
})

test('creator theme and navigation settings carry through to the preview', async ({ page }) => {
  await page.route('https://example.com/banner.png', route => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=', 'base64') }))
  await page.addInitScript(() => localStorage.setItem('venAuthToken', 'test-token'))
  let saved: any = null
  let definition: any = { id: '123', title: 'Feedback', status: 'draft', settings: { layout_mode: 'focus' }, pages: [{ id: 'p1', title: 'Page 1', position: 1, questions: [{ id: 'q1', page_id: 'p1', type: 'short', question: 'Your name', position: 0, required: true }] }] }
  await page.route('**/api/**', async route => {
    const req = route.request(); const path = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (path.endsWith('/app-forms/123')) {
      if (req.method() === 'PATCH') {
        saved = req.postDataJSON()
        // Mirror FormSetting's fillable columns; unknown top-level settings are dropped.
        const allowed = ['layout_mode', 'header', 'typography', 'theme', 'navigation', 'welcome_screen', 'completion_screen', 'sharing', 'security', 'integrations', 'responses']
        const settings = Object.fromEntries(Object.entries(saved.settings).filter(([key]) => allowed.includes(key)))
        definition = { ...definition, ...saved, settings, pages: saved.pages.map((p: any) => ({ ...p, questions: saved.questions.filter((q: any) => q.page_id === p.id) })) }
      }
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: definition }) })
    }
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: [] }) })
  })
  await page.goto('/forms/123/edit', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.block-item-new input[type="text"]').first()).toHaveValue('Your name', { timeout: 30000 })
  await page.getByRole('button', { name: 'Design', exact: true }).click()
  await page.getByRole('button', { name: 'Coastal', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Coastal', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Layout', exact: true }).click()
  await page.getByRole('switch', { name: 'Show progress bar' }).click()
  await page.getByRole('switch', { name: 'Show question numbers' }).click()
  await page.getByRole('button', { name: 'Inline', exact: true }).click()
  await page.getByRole('button', { name: 'Compact', exact: true }).click()
  await page.getByRole('button', { name: 'Screens', exact: true }).click()
  await page.getByLabel('Welcome image URL').fill('https://example.com/banner.png')
  await page.getByLabel('Button destination URL').fill('https://example.com/thanks')
  await page.getByRole('button', { name: 'Close design panel' }).click()
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const preview = page.getByRole('region', { name: 'Form preview' })
  await expect(preview.locator('.welcome-card__image')).toHaveAttribute('src', 'https://example.com/banner.png', { timeout: 15000 })
  await preview.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(preview.getByRole('progressbar')).toHaveCount(0)
  await expect(preview.getByText('Question 1', { exact: true })).toBeVisible()
  await expect(preview.locator('.form-question-layout')).toHaveClass(/md:grid/)
  expect(saved.settings.theme.primary_color).toBe('#307FE2')
  expect(saved.settings.navigation.show_progress).toBe(false)
  expect(saved.settings.navigation.form_density).toBe('compact')
  expect(saved.settings.navigation.label_placement).toBe('inline')
  expect(saved.settings.navigation.show_question_number).toBe(true)
  expect(saved.settings.completion_screen.button_url).toBe('https://example.com/thanks')
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('.block-item-new input[type="text"]').first()).toHaveValue('Your name', { timeout: 30000 })
  await page.getByRole('button', { name: 'Design', exact: true }).click()
  await page.getByRole('button', { name: 'Layout', exact: true }).click()
  await expect(page.getByRole('switch', { name: 'Show progress bar' })).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByRole('switch', { name: 'Show question numbers' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('button', { name: 'Inline', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Compact', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('payment status is clearly translated for a guest', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('app-locale', 'fr'))
  await page.goto('/f/feedback/success?payment=pending', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Paiement en cours' })).toBeVisible({ timeout: 30000 })
  await expect(page.getByText('Confirmation en attente')).toBeVisible()
  await expect(page.getByText('Payment intent', { exact: true })).toHaveCount(0)
})

test('a featured template is created in the selected interface language', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('venAuthToken', 'test-token'); localStorage.setItem('app-locale', 'fr') })
  let created: any = null
  await page.route('**/api/**', async route => {
    const req = route.request(); const path = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (path.endsWith('/app-forms') && req.method() === 'GET') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: [] }) })
    if (path.endsWith('/app-forms') && req.method() === 'POST') created = { ...req.postDataJSON(), id: '123', status: 'draft' }
    else if (path.endsWith('/app-forms/123') && req.method() === 'PATCH') {
      const payload = req.postDataJSON()
      created = { ...created, ...payload, pages: payload.pages.map((p: any) => ({ ...p, questions: payload.questions.filter((q: any) => q.page_id === p.id) })) }
    }
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: created ?? [] }) })
  })
  await page.goto('/forms', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Demande de projet/ }).click()
  await page.waitForURL(/\/forms\/123\/edit/, { timeout: 15000 })
  await expect(page.locator('.block-item-new input[type="text"]').first()).toHaveValue('Votre nom', { timeout: 30000 })
  expect(created.title).toBe('Parlez-nous de votre projet')
  expect(created.pages[0].questions[2].options.map((option: any) => option.label)).toEqual(['Stratégie', 'Design', 'Développement', 'Autre'])
  await page.getByRole('button', { name: 'Design', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Littoral', exact: true })).toBeVisible()
  await expect(page.getByText('Thèmes prédéfinis', { exact: true })).toBeVisible()
})

test('public rich text keeps formatting without running untrusted markup', async ({ page }) => {
  const definition = form('classic') as any
  definition.settings.welcome_screen.enabled = false
  definition.pages[0].questions = [{ id: '1', type: 'statement', question: 'Instructions', position: 0, config: { rich_text: '<p><strong>Read this</strong><img src=x onerror="window.__unsafeFormHtml=1"><script>window.__unsafeFormHtml=1</script></p>' } }]
  await page.route('**/api/**', route => route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: definition }) }))
  await page.goto('/f/feedback', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Read this')).toBeVisible({ timeout: 30000 })
  await expect(page.locator('.form-question-layout strong')).toHaveText('Read this')
  await expect(page.locator('.form-question-layout [onerror], .form-question-layout script')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).__unsafeFormHtml)).toBeUndefined()
})

test('a guest can reach and complete the simulated payment step', async ({ page }) => {
  await page.addInitScript(() => {
    ;(window as any).Stripe = () => ({
      elements: () => ({
        create: () => ({ mount: (element: HTMLElement) => { element.textContent = 'Mock payment field' }, unmount: () => {}, on: () => {} }),
        submit: async () => ({}),
      }),
      confirmPayment: async () => ({}),
    })
  })
  const definition: any = form('focus')
  definition.settings.welcome_screen.enabled = false
  definition.pages[0].questions = [{ id: '1', type: 'short', question: 'Your name', required: true, position: 0 }]
  definition.payment = { enabled: true, amount_cents: 1200, currency: 'USD', mode: 'platform' }
  let intents = 0
  await page.route('**/api/**', async route => {
    const req = route.request(); const path = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    let data: any = []
    if (path.endsWith('/forms/feedback') && req.method() === 'GET') data = definition
    else if (path.endsWith('/forms/feedback/responses')) data = { response: { id: 12 }, next: { type: 'payment' } }
    else if (path.endsWith('/payments/intent')) { intents++; data = { client_secret: 'test-secret', publishable_key: 'test-key', payment_intent_id: 'pi_test', amount_cents: 1200, currency: 'USD', status: 'requires_payment_method' } }
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data }) })
  })
  await page.goto('/f/feedback', { waitUntil: 'domcontentloaded' })
  await page.getByRole('textbox', { name: /Your name/ }).fill('Ada', { timeout: 30000 })
  await page.getByRole('button', { name: 'Submit form' }).click()
  await expect(page.getByText('Mock payment field')).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('button', { name: 'Pay & Submit' })).toBeEnabled()
  await page.getByRole('button', { name: 'Pay & Submit' }).click()
  await expect(page.getByRole('heading', { name: 'Thank you for your payment' })).toBeVisible({ timeout: 15000 })
  expect(intents).toBe(1)
})

test('payment setup failure exposes a retry instead of an endless loader', async ({ page }) => {
  await page.addInitScript(() => {
    let attempts = 0
    ;(window as any).Stripe = () => {
      const shouldFail = ++attempts === 1
      return { elements: () => ({ create: () => ({ mount: (el: HTMLElement) => { if (shouldFail) throw new Error('Mount failed'); el.textContent = 'Recovered payment field' }, unmount: () => {}, on: () => {} }), submit: async () => ({}) }), confirmPayment: async () => ({}) }
    }
  })
  const definition: any = form('focus')
  definition.settings.welcome_screen.enabled = false
  definition.pages[0].questions = [{ id: '1', type: 'short', question: 'Your name', required: true, position: 0 }]
  definition.payment = { enabled: true, amount_cents: 1200, currency: 'USD', mode: 'platform' }
  let intents = 0
  await page.route('**/api/**', async route => {
    const req = route.request(); const path = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    let data: any = []
    if (path.endsWith('/forms/feedback') && req.method() === 'GET') data = definition
    else if (path.endsWith('/forms/feedback/responses')) data = { response: { id: 12 }, next: { type: 'payment' } }
    else if (path.endsWith('/payments/intent')) { intents++; data = { client_secret: 'test-secret', publishable_key: 'test-key', payment_intent_id: 'pi_test', amount_cents: 1200, currency: 'USD' } }
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data }) })
  })
  await page.goto('/f/feedback', { waitUntil: 'domcontentloaded' })
  await page.getByRole('textbox', { name: /Your name/ }).fill('Ada', { timeout: 30000 })
  await page.getByRole('button', { name: 'Submit form' }).click()
  await expect(page.getByRole('alert')).toHaveText('Unable to display payment. Please refresh and try again.', { timeout: 15000 })
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByText('Recovered payment field')).toBeVisible()
  expect(intents).toBe(1)
})

test('a guest can retry when the form initially fails to load', async ({ page }) => {
  let attempts = 0
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/forms/feedback')) {
      attempts++
      return route.fulfill({ status: attempts === 1 ? 503 : 200, headers: cors, contentType: 'application/json', body: JSON.stringify(attempts === 1 ? {} : { data: form() }) })
    }
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ data: [] }) })
  })
  await page.goto('/f/feedback', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Could not load this form. Please try again.')).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Share your feedback' })).toBeVisible()
  expect(attempts).toBe(2)
})

test('guest can use Arabic with right-to-left direction and restore the selected language', async ({ page }) => {
  await routeApi(page)
  await page.goto('/f/feedback', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Share your feedback' })).toBeVisible({ timeout: 30000 })
  await page.getByLabel('Language').selectOption('ar')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { name: 'Share your feedback' })).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.getByLabel('اللغة')).toHaveValue('ar')
  await page.getByLabel('اللغة').selectOption('en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
})
