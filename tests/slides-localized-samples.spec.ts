import { test, expect } from '@playwright/test'

test('new themed decks and slide placeholders use the chosen language', async ({ page }) => {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('app-locale', 'es'); localStorage.setItem('venAuthToken', 'test-token') })
  await page.goto('/slides/new', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.avthumb')).toHaveCount(1, { timeout: 30000 })
  const result = await page.evaluate(async () => {
    const slides = await import('/src/utils/avnacSlideTemplates.ts')
    const i18n = await import('/src/i18n/index.ts')
    const text = (docs: any[]) => docs.flatMap(doc => doc.fabric.objects.map((obj: any) => obj.text).filter(Boolean))
    const spanish = text(slides.createAvnacSlidesForTheme('pitch'))
    const blank = text([slides.createDefaultAvnacSlide()])
    const spanishTitle = slides.getAvnacDeckThemeTitle('pitch')
    i18n.setLocale('ar')
    const arabic = text(slides.createAvnacSlidesForTheme('pitch'))
    return { spanish, blank, spanishTitle, arabic }
  })
  expect(result.spanish).toContain('Preparado para su audiencia')
  expect(result.blank).toContain('Haz clic para añadir un título')
  expect(result.spanishTitle).not.toBe('Pitch Deck Presentation')
  expect(result.arabic).not.toContain('Prepared for your audience')
  expect(result.arabic.some((text: string) => /[\u0600-\u06ff]/.test(text))).toBe(true)
})
