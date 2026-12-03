import { expect, test } from '@playwright/test'

test('new story defaults are localized and title detection preserves authored text', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear()
    localStorage.setItem('app-locale', 'es')
    localStorage.setItem('venAuthToken', 'test-token')
  })
  await page.goto('/slides/new', { waitUntil: 'domcontentloaded' })
  const result = await page.evaluate(async () => {
    const { useStoryEditor } = await import('/src/composables/useStoryEditor.ts')
    const { useStoryPersistence } = await import('/src/composables/useStoryPersistence.ts')
    const { setLocale } = await import('/src/i18n/index.ts')
    const editor = useStoryEditor()
    const persistence = useStoryPersistence({ editor })
    const initial = { title: persistence.storyTitle.value, scene: editor.scenes.value[0].name, guess: persistence.guessTitleFromDocument() }
    setLocale('fr')
    const next = editor.addScene().name
    ;(editor.document.value.scenes[0].blocks[0].content as { html: string }).html = '<h1>Product launch</h1>'
    persistence.markDirty()
    const detected = persistence.storyTitle.value
    const otherEditor = useStoryEditor({ initialDocument: editor.document.value })
    const other = useStoryPersistence({ editor: otherEditor })
    other.setTitle('My existing title')
    const preserved = other.storyTitle.value
    persistence.cancelAutosave()
    other.cancelAutosave()
    return { initial, next, detected, preserved }
  })
  expect(result.initial.title).not.toBe('Untitled Story')
  expect(result.initial.scene).not.toBe('Scene 1')
  expect(result.initial.guess).toBeNull()
  expect(result.next).toBe('Scène 2')
  expect(result.detected).toBe('Product launch')
  expect(result.preserved).toBe('My existing title')
})
