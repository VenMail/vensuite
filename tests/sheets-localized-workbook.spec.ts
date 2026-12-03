import { test, expect } from '@playwright/test'

test('new templates use the selected language without changing formulas or existing data', async ({ page }) => {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('app-locale', 'es'); localStorage.setItem('venAuthToken', 'test-token') })
  await page.goto('/slides/new', { waitUntil: 'domcontentloaded' })
  const result = await page.evaluate(async () => {
    const templates = await import('/src/constants/sheetTemplates.ts')
    const localizer = await import('/src/utils/localizeSpreadsheetTemplate.ts')
    const i18n = await import('/src/i18n/index.ts')
    const original = templates.spreadsheetTemplateMap.budget.workbookData
    const spanishDefinition = templates.resolveSpreadsheetTemplateDefinition('budget')
    const spanish: any = spanishDefinition.workbookData
    const referenced: any = JSON.parse(JSON.stringify(original))
    referenced.sheets[0].formulas.C1 = '=COUNTIF(A1:A5,"Income")'
    referenced.sheets[0].formulas.C2 = '=Budget!B7'
    const preserved: any = localizer.localizeSpreadsheetTemplate(referenced)
    i18n.setLocale('ar')
    const locale = i18n.getLocale()
    const translated = i18n.t('SpreadsheetSamples.s2')
    const arabic: any = templates.resolveSpreadsheetTemplateDefinition('budget').workbookData
    return { original, spanish, preserved, arabic, locale, translated, spanishTitle: spanishDefinition.workbookTitle }
  })
  expect(result.spanish.sheets[0].data[0][0]).toBe('Presupuesto mensual')
  expect(result.spanishTitle).not.toBe('Monthly Budget')
  expect(result.original.sheets[0].data[0][0]).toBe('Monthly Budget')
  expect(result.spanish.sheets[0].formulas).toEqual(result.original.sheets[0].formulas)
  expect(result.preserved.sheets[0].data).toEqual(result.original.sheets[0].data)
  expect(result.preserved.sheets[0].sheetTitle).toBe(result.original.sheets[0].sheetTitle)
  expect(result.locale).toBe('ar')
  expect(result.translated).toMatch(/[\u0600-\u06ff]/)
  expect(result.arabic.sheets[0].data[0][0]).toMatch(/[\u0600-\u06ff]/)
})
