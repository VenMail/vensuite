import { test, expect, type Page, type Route } from '@playwright/test'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'access-control-allow-headers': '*' }
const slide = (text: string) => ({ v: 2, artboard: { width: 4000, height: 2250 }, bg: { type: 'solid', color: '#fff' }, fabric: { version: '6.6.1', objects: [{ type: 'Textbox', left: 200, top: 200, width: 2200, fontSize: 100, fill: '#111', text }] } })
const json = (route: Route, data: unknown, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify({ data }) })

async function auth(page: Page) {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('venAuthToken', 'test-token') })
  await page.routeWebSocket(/^wss:\/\/w\.venmail\.io:8443/, socket => socket.onMessage(() => undefined))
}

test.setTimeout(120000)

test('slide changes, notes and slide operations survive save and reload', async ({ page }) => {
  await auth(page)
  let doc: any = { id: '123', title: 'Test deck', file_name: 'Test deck.pptx', file_type: 'pptx', is_folder: false, can_edit: true, privacy_type: 7, content: JSON.stringify({ version: 3, title: 'Test deck', slides: [slide('First slide'), slide('Second slide')], notes: ['', ''] }) }
  const saves: any[] = []
  await page.route('**/api/**', async route => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(request.url()).pathname.endsWith('/app-files/123')) {
      if (request.method() === 'PUT') { doc = { ...doc, ...request.postDataJSON() }; saves.push(JSON.parse(doc.content)); return json(route, doc) }
      if (request.method() === 'GET') return json(route, doc)
    }
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.avnac-host__loading')).toHaveCount(0, { timeout: 30000 })
  await expect(page.locator('.avthumb')).toHaveCount(2, { timeout: 30000 })
  await page.locator('.avthumb').nth(1).click()
  await expect(page.locator('.avnac-host__loading')).toHaveCount(0)
  await page.keyboard.press('Control+Alt+n')
  await page.locator('.snp__textarea').fill('Notes for the second slide')
  await page.locator('button[title="Add slide"]').click()
  await expect(page.locator('.avnac-host__loading')).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(page.locator('.avthumb')).toHaveCount(2)
  await expect(page.locator('.avnac-host__loading')).toHaveCount(0)
  await expect(page.locator('.snp__textarea')).toHaveValue('Notes for the second slide')
  await page.keyboard.press('Control+Shift+z')
  await expect(page.locator('.avthumb')).toHaveCount(3)
  // Saving immediately after redo must wait until the new canvas is loaded.
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(() => saves.length, { timeout: 15000 }).toBeGreaterThan(0)
  const saved = saves.at(-1)
  expect(saved.slides).toHaveLength(3)
  expect(saved.slides[0].fabric.objects.some((o: any) => o.text === 'First slide')).toBe(true)
  expect(saved.slides[1].fabric.objects.some((o: any) => o.text === 'Second slide')).toBe(true)
  expect(saved.slides[2].fabric.objects.some((o: any) => o.text === 'Click to add title')).toBe(true)
  expect(saved.notes[1]).toBe('Notes for the second slide')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('.avnac-host__loading')).toHaveCount(0, { timeout: 30000 })
  await expect(page.locator('.avthumb')).toHaveCount(3)
  await page.locator('.avthumb').nth(1).click()
  await expect(page.locator('.avnac-host__loading')).toHaveCount(0)
  await page.keyboard.press('Control+Alt+n')
  await expect(page.locator('.snp__textarea')).toHaveValue('Notes for the second slide')
})

test('unreadable slide content cannot be overwritten', async ({ page }) => {
  await auth(page)
  let writes = 0
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (route.request().method() !== 'GET') writes++
    if (new URL(route.request().url()).pathname.endsWith('/app-files/123')) return json(route, { id: '123', title: 'Bad deck', file_type: 'pptx', content: '{bad json', can_edit: true })
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Presentation unavailable')).toBeVisible({ timeout: 30000 })
  expect(writes).toBe(0)
})

test('an existing deck is not editable until its delayed load finishes', async ({ page }) => {
  await auth(page)
  let releaseDeck: () => void = () => {}
  const deckGate = new Promise<void>(resolve => { releaseDeck = resolve })
  let requested = false
  let writes = 0
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-files/123')) {
      if (route.request().method() !== 'GET') { writes++; return json(route, {}) }
      requested = true
      await deckGate
      return json(route, { id: '123', title: 'Loaded deck', file_type: 'pptx', can_edit: true, content: JSON.stringify({ slides: [slide('Original slide')], notes: [''] }) })
    }
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => requested).toBe(true)
  await expect(page.getByRole('status')).toContainText('Loading')
  await expect(page.locator('.avnac-host')).toHaveCount(0)
  await expect(page.locator('.stb-title')).toHaveCount(0)
  expect(writes).toBe(0)
  releaseDeck()
  await expect(page.locator('.avthumb')).toHaveCount(1, { timeout: 30000 })
  await expect(page.locator('.stb-title')).toHaveText('Loaded deck')
})

test('an unreadable deck can be retried without leaving the editor', async ({ page }) => {
  await auth(page)
  let reads = 0
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-files/123')) {
      reads++
      const content = reads === 1 ? '{bad json' : JSON.stringify({ slides: [slide('Recovered slide')], notes: [''] })
      return json(route, { id: '123', title: 'Recovered deck', file_type: 'pptx', can_edit: true, content })
    }
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Presentation unavailable')).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('.avthumb')).toHaveCount(1, { timeout: 30000 })
  await expect(page.locator('.stb-title')).toHaveText('Recovered deck')
  expect(reads).toBeGreaterThan(1)
})

test('a new blank deck opens with an editable slide', async ({ page }) => {
  await auth(page)
  await page.route('**/api/**', route => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: cors }) : json(route, []))
  await page.goto('/slides/new', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.avthumb')).toHaveCount(1, { timeout: 30000 })
  await expect(page.getByRole('button', { name: 'Add slide' })).toBeEnabled({ timeout: 30000 })
})

test('a new deck uses the selected language for its default title', async ({ page }) => {
  await auth(page)
  await page.addInitScript(() => localStorage.setItem('app-locale', 'es'))
  await page.route('**/api/**', route => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: cors }) : json(route, []))
  await page.goto('/slides/new', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.avthumb')).toHaveCount(1, { timeout: 30000 })
  await expect(page.locator('.stb-title')).toHaveText('Presentación sin título')
})

test('forms retry errors and show responsive cards and templates', async ({ page }) => {
  await auth(page)
  let calls = 0
  const forms = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), title: `Form ${i + 1}`, status: 'draft', form: { questions: [{ id: 'q' }] }, created_at: '2026-01-01' }))
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-forms')) { calls++; return calls === 1 ? json(route, { message: 'Unavailable' }, 500) : json(route, forms) }
    return json(route, [])
  })
  await page.goto('/forms', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('alert').getByText('Could not load forms. Please try again.')).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.locator('article')).toHaveCount(8)
  await expect(page.getByText('Stories', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'See all templates' }).click()
  await expect(page.getByRole('button', { name: 'Show fewer templates' })).toBeVisible()
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    const dimensions = await page.locator('[data-forms-scroll-root]').evaluate(el => ({ client: el.clientWidth, scroll: el.scrollWidth, height: el.clientHeight, content: el.scrollHeight }))
    expect(dimensions.scroll).toBe(dimensions.client)
    expect(dimensions.content).toBeGreaterThan(dimensions.height)
  }
})


test('a failed slide sync remains unsaved', async ({ page }) => {
  await auth(page)
  const doc = { id: '123', title: 'Test deck', file_name: 'Test.pptx', file_type: 'pptx', can_edit: true, content: JSON.stringify({ title: 'Test deck', slides: [slide('A slide')], notes: [''] }) }
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-files/123')) return route.request().method() === 'PUT' ? json(route, {}, 500) : json(route, doc)
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.avnac-host__loading')).toHaveCount(0, { timeout: 30000 })
  await page.locator('.stb-title').fill('Changed deck')
  await page.locator('.stb-title').blur()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.stb-status')).toHaveText('Unsaved', { timeout: 15000 })
})

test('form edits appear in preview without submitting a response', async ({ page }) => {
  await auth(page)
  let writes = 0
  let submissions = 0
  let form: any = { id: '123', title: 'Feedback', status: 'draft', settings: { layout_mode: 'focus' }, pages: [{ id: 'p1', title: 'Page 1', position: 1, questions: [{ id: 'q1', page_id: 'p1', type: 'short', question: 'Your name', position: 0, required: true }] }] }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (path.includes('response') && request.method() !== 'GET') submissions++
    if (path.endsWith('/app-forms/123')) {
      if (request.method() === 'PATCH') {
        writes++
        const payload = request.postDataJSON()
        form = { ...form, ...payload, pages: payload.pages.map((p: any) => ({ ...p, questions: payload.questions.filter((q: any) => q.page_id === p.id) })) }
      }
      return json(route, form)
    }
    return json(route, [])
  })
  await page.goto('/forms/123/edit', { waitUntil: 'domcontentloaded' })
  const question = page.locator('.block-item-new input[type="text"]').first()
  await expect(question).toHaveValue('Your name', { timeout: 30000 })
  await question.fill('What is your name?')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const preview = page.getByRole('region', { name: 'Form preview' })
  await expect(preview).toBeVisible({ timeout: 15000 })
  await expect(preview).toContainText('Feedback', { timeout: 15000 })
  const start = preview.getByRole('button', { name: 'Start', exact: true })
  if (await start.isVisible()) await start.click()
  await expect(preview).toContainText('What is your name?', { timeout: 15000 })
  expect(writes).toBeGreaterThan(0)
  await preview.getByRole('textbox').fill('A test answer')
  await preview.getByRole('button', { name: 'Submit form' }).click()
  await expect(preview).toContainText('No response was submitted.')
  expect(submissions).toBe(0)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(question).toHaveValue('What is your name?')
})


test('saving during an asynchronous slide load waits for the complete slide', async ({ page }) => {
  await auth(page)
  let releaseImage: () => void = () => {}
  const imageGate = new Promise<void>(resolve => { releaseImage = resolve })
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=', 'base64')
  await page.route('**/slow-slide-image.png', async route => { await imageGate; await route.fulfill({ status: 200, contentType: 'image/png', headers: cors, body: png }) })
  const second = slide('Second with image')
  second.fabric.objects.push({ type: 'Image', src: 'http://127.0.0.1:5173/slow-slide-image.png', left: 10, top: 10, width: 1, height: 1 } as any)
  let saved: any = null
  let doc: any = { id: '123', title: 'Test deck', file_type: 'pptx', can_edit: true, content: JSON.stringify({ slides: [slide('First'), second], notes: ['', ''] }) }
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-files/123')) {
      if (route.request().method() === 'PUT') { doc = { ...doc, ...route.request().postDataJSON() }; saved = JSON.parse(doc.content) }
      return json(route, doc)
    }
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.avnac-host__loading')).toHaveCount(0, { timeout: 30000 })
  await expect(page.getByRole('button', { name: 'Slide 2' })).toBeEnabled({ timeout: 30000 })
  await page.locator('.avthumb').nth(1).click()
  await expect(page.locator('.avnac-host__loading')).toBeVisible()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.stb-status')).toHaveText('Saving...')
  expect(saved).toBeNull()
  releaseImage()
  await expect.poll(() => saved, { timeout: 15000 }).not.toBeNull()
  expect(saved.slides[1].fabric.objects.some((o: any) => o.text === 'Second with image')).toBe(true)
  expect(saved.slides[1].fabric.objects.some((o: any) => o.type?.toLowerCase() === 'image')).toBe(true)
})

test('a premium form template is created with its questions and opens in the builder', async ({ page }) => {
  await auth(page)
  let created: any = null
  let updates = 0
  await page.route('**/api/**', async route => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (path.endsWith('/app-forms') && req.method() === 'GET') return json(route, [])
    if (path.endsWith('/app-forms') && req.method() === 'POST') {
      created = { ...req.postDataJSON(), id: '123', status: 'draft' }
      return json(route, created, 201)
    }
    if (path.endsWith('/app-forms/123') && req.method() === 'PATCH') {
      updates++
      const payload = req.postDataJSON()
      created = { ...created, ...payload, pages: payload.pages.map((p: any) => ({ ...p, questions: payload.questions.filter((q: any) => q.page_id === p.id) })) }
      return json(route, created)
    }
    if (path.endsWith('/app-forms/123') && req.method() === 'GET') return json(route, created)
    return json(route, [])
  })
  await page.goto('/forms', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Project inquiry/ }).click()
  await page.waitForURL(/\/forms\/123\/edit/, { timeout: 15000 })
  await expect(page.locator('.block-item-new')).toHaveCount(5, { timeout: 30000 })
  await expect(page.locator('.block-item-new input[type="text"]').first()).toHaveValue('Your name')
  expect(updates).toBeGreaterThan(0)
  expect(created.settings.theme.primary_color).toBe('#5138A5')
})

test('a recovered save does not retry an older queued deck', async ({ page }) => {
  await auth(page)
  let doc: any = { id: '123', title: 'Original', file_name: 'Original.pptx', file_type: 'pptx', can_edit: true, content: JSON.stringify({ title: 'Original', slides: [slide('First')], notes: [''] }) }
  const requests: string[] = []
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-files/123')) {
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON()
        requests.push(body.title)
        if (requests.length === 1) return json(route, {}, 500)
        doc = { ...doc, ...body }
      }
      return json(route, doc)
    }
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Slide 1' })).toBeEnabled({ timeout: 30000 })
  const title = page.locator('.stb-title')
  await title.fill('Older'); await title.blur()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.stb-status')).toHaveText('Unsaved', { timeout: 15000 })
  await title.fill('Newer'); await title.blur()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.stb-status')).toHaveText('Saved', { timeout: 15000 })
  expect(requests).toEqual(['Older', 'Newer'])
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.waitForTimeout(1000)
  expect(requests).toEqual(['Older', 'Newer'])
  expect(doc.title).toBe('Newer')
})

test('an in-flight retry cannot overwrite a newer slide save', async ({ page }) => {
  await auth(page)
  await page.addInitScript(() => {
    const realSetInterval = window.setInterval.bind(window)
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: any[]) => {
      if (timeout === 30000 && typeof handler === 'function') {
        ;(window as any).__runFileSync = () => handler(...args)
        return realSetInterval(handler, 999999, ...args)
      }
      return realSetInterval(handler, timeout, ...args)
    }) as typeof window.setInterval
  })
  let releaseRetry: () => void = () => {}
  const retryGate = new Promise<void>(resolve => { releaseRetry = resolve })
  let doc: any = { id: '123', title: 'Original', file_name: 'Original.pptx', file_type: 'pptx', can_edit: true, content: JSON.stringify({ title: 'Original', slides: [slide('First')], notes: [''] }) }
  const requests: string[] = []
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-files/123')) {
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON()
        requests.push(body.title)
        if (requests.length === 1) return json(route, {}, 500)
        if (requests.length === 2) await retryGate
        doc = { ...doc, ...body }
      }
      return json(route, doc)
    }
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Slide 1' })).toBeEnabled({ timeout: 30000 })
  const title = page.locator('.stb-title')
  await title.fill('Older'); await title.blur()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.stb-status')).toHaveText('Unsaved', { timeout: 15000 })
  await page.evaluate(() => (window as any).__runFileSync())
  await expect.poll(() => requests.length).toBe(2)
  await title.fill('Newer'); await title.blur()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  releaseRetry()
  await expect.poll(() => requests.length, { timeout: 15000 }).toBe(3)
  await expect(page.locator('.stb-status')).toHaveText('Saved', { timeout: 15000 })
  expect(requests).toEqual(['Older', 'Older', 'Newer'])
  expect(doc.title).toBe('Newer')
})

test('a locally created deck moves to its server URL after recovery', async ({ page }) => {
  await auth(page)
  let creates = 0
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-files') && route.request().method() === 'POST') {
      creates++
      if (creates === 1) return json(route, {}, 500)
      return json(route, { ...route.request().postDataJSON(), id: 'server123', can_edit: true }, 201)
    }
    return json(route, [])
  })
  await page.goto('/slides/new', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Slide 1' })).toBeEnabled({ timeout: 30000 })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.stb-status')).toHaveText('Unsaved', { timeout: 15000 })
  await expect(page).toHaveURL(/\/slides\/[0-9a-f-]{36}$/)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page).toHaveURL(/\/slides\/server123$/, { timeout: 15000 })
  await expect(page.locator('.stb-status')).toHaveText('Saved')
  expect(creates).toBe(2)
})

test('slide toolbar translates menus for Arabic', async ({ page }) => {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('venAuthToken', 'test-token'); localStorage.setItem('app-locale', 'ar') })
  await page.routeWebSocket(/^wss:\/\/w\.venmail\.io:8443/, socket => socket.onMessage(() => undefined))
  await page.route('**/api/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (new URL(route.request().url()).pathname.endsWith('/app-files/123')) return json(route, { id: '123', title: 'Test deck', file_type: 'pptx', can_edit: true, content: JSON.stringify({ title: 'Test deck', slides: [slide('First slide')], notes: [''] }) })
    return json(route, [])
  })
  await page.goto('/slides/123', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.getByRole('button', { name: 'ملف', exact: true }).click({ timeout: 30000 })
  await expect(page.getByRole('button', { name: 'عرض جديد', exact: true })).toBeVisible()
})
