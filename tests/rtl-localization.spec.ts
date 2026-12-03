import { test, expect, type Route } from '@playwright/test'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS', 'access-control-allow-headers': '*' }
test.setTimeout(90000)

test('Arabic guest form stays navigable at a narrow mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.addInitScript(() => localStorage.setItem('app-locale', 'ar'))
  const form = { id:'1', title:'My form', slug:'rtl', settings:{layout_mode:'focus', theme:{primary_color:'#FF5C39'}, navigation:{show_progress:true,allow_back:true},welcome_screen:{enabled:true,button_text:'Start'}}, pages:[{id:'p', title:'Page',questions:[{id:'q1',type:'short',question:'Question one',required:true,position:0},{id:'q2',type:'short',question:'Question two',required:true,position:1}]}] }
  await page.route('**/api/**', async (route: Route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({status:204,headers:cors})
    return route.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify({data:form})})
  })
  await page.goto('/f/rtl', {waitUntil:'domcontentloaded'})
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.getByRole('button', {name:'ابدأ', exact:true}).click({timeout:30000})
  await expect(page.getByRole('textbox', {name:/Question one/})).toBeVisible()
  await page.getByRole('textbox', {name:/Question one/}).fill('مرحبا')
  const next = page.getByRole('button', {name:/التالي/})
  await expect(next.locator('svg')).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)')
  await next.click()
  await expect(page.getByRole('textbox', {name:/Question two/})).toBeVisible()
  await page.getByRole('button', {name:/رجوع/}).click()
  await expect(page.getByRole('textbox', {name:/Question one/})).toHaveValue('مرحبا')
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('Arabic presentation error uses translated copy', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('venAuthToken','test-token'); localStorage.setItem('app-locale','ar') })
  await page.route('**/api/**', async (route: Route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({status:204,headers:cors})
    const data = new URL(route.request().url()).pathname.endsWith('/app-files/123') ? {id:'123',title:'Bad deck',file_type:'pptx',content:'{bad json',can_edit:true} : []
    return route.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify({data})})
  })
  await page.goto('/slides/123', {waitUntil:'domcontentloaded'})
  await expect(page.locator('html')).toHaveAttribute('dir','rtl')
  await expect(page.getByRole('alert').getByText('العرض التقديمي غير متاح')).toBeVisible({timeout:30000})
  await expect(page.getByRole('button', {name:'العودة إلى العروض التقديمية'})).toBeVisible()
})
