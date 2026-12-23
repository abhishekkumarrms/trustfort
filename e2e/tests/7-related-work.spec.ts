import { expect, test, type Page } from '@playwright/test'
import { ADMIN, API, publish, saveDraft, signIn, uploadTo, visit } from './helpers'

const BTL = 'BTL & Brand Activations'
const area = (page: Page, service = BTL) => page.locator('section[data-section=service]').filter({ hasText: service })
const items = (page: Page) => page.getByRole('listitem').filter({ has: page.getByRole('textbox', { name: 'Title' }) })
const live = async (page: Page, name = BTL) => {
  const all = await (await page.request.get(`${API}/api/v1/public/services`)).json()
  return (all.items ?? all).find((s: { name: string }) => s.name === name).related as { title: string; image: unknown }[]
}

test.describe.configure({ mode: 'serial' })

test('Scenario A: add "Spotify Activations" with a picture and see it on the website', async ({ page, browser }) => {
  await signIn(page)
  await page.goto(`${ADMIN}/content/services/related-work`)
  await page.getByRole('button', { name: new RegExp(BTL) }).click()
  await expect(page.getByRole('button', { name: new RegExp(BTL) })).toHaveAttribute('aria-current', 'true')
  await expect(items(page).first()).toBeVisible()
  const before = await items(page).count()
  const others = await live(page, 'Packaging Solutions')

  await page.getByRole('button', { name: 'Add work' }).click()
  await uploadTo(page, true, ['photo-1.jpg'])
  await expect(items(page)).toHaveCount(before + 1)
  const added = items(page).last()
  await added.getByLabel('Title').fill('Spotify Activations')
  await added.getByLabel('Image description').fill('Visitors at the Spotify stand')

  // the preview works before anything is saved
  const preview = page.frameLocator('iframe[title="Related work preview"]')
  const button = preview.getByRole('button', { name: 'Spotify Activations' })
  await button.hover()
  await expect(preview.getByRole('img', { name: 'Visitors at the Spotify stand' })).toBeVisible()
  expect(await preview.locator('body').evaluate((b) => b.ownerDocument.compatMode)).toBe('CSS1Compat')

  await saveDraft(page)
  expect((await live(page)).map((r) => r.title)).not.toContain('Spotify Activations') // a draft stays private
  await publish(page)
  expect((await live(page)).map((r) => r.title)).toContain('Spotify Activations')
  expect(await live(page, 'Packaging Solutions')).toEqual(others) // each service has its own collection

  const site = await visit(browser, '/services')
  const part = area(site)
  const stage = part.locator('[data-showing]')
  const pill = part.getByRole('button', { name: 'Spotify Activations' })
  await pill.scrollIntoViewIfNeeded()
  await expect(stage).toHaveAttribute('data-showing', 'default')
  const height = await site.evaluate(() => document.documentElement.scrollHeight)
  await pill.hover()
  await expect(stage).not.toHaveAttribute('data-showing', 'default')
  const picture = part.getByRole('img', { name: 'Visitors at the Spotify stand' })
  await expect(picture).toHaveCSS('opacity', '1')
  expect(await picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  expect(await site.evaluate(() => document.documentElement.scrollHeight)).toBe(height) // nothing moves

  // leaving restores the first picture; a click keeps the chosen one
  await site.mouse.move(2, 2)
  await expect(stage).toHaveAttribute('data-showing', 'default')
  await pill.click()
  await site.mouse.move(2, 2)
  await site.waitForTimeout(300)
  await expect(stage).not.toHaveAttribute('data-showing', 'default')
  await expect(pill).toHaveAttribute('aria-pressed', 'true')

  // an item without a picture of its own keeps the service photo
  await part.getByRole('button', { name: 'Spotify Activations' }).press('Escape')
  await part.getByRole('button').first().hover()
  await expect(stage).toHaveAttribute('data-showing', 'default')
})

test('related work by touch, by keyboard, and when a picture cannot load', async ({ browser }) => {
  const phone = await visit(browser, '/services', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const part = area(phone)
  const stage = part.locator('[data-showing]')
  await part.getByRole('button', { name: 'Spotify Activations' }).tap()
  await expect(stage).not.toHaveAttribute('data-showing', 'default')
  await expect(part.getByRole('img', { name: 'Visitors at the Spotify stand' })).toHaveCSS('opacity', '1')
  expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

  const desk = await visit(browser, '/services')
  const pills = area(desk).getByRole('button')
  await pills.nth((await pills.count()) - 2).focus()
  await desk.keyboard.press('Tab')
  await expect(area(desk).getByRole('button', { name: 'Spotify Activations' })).toBeFocused()
  await expect(area(desk).locator('[data-showing]')).not.toHaveAttribute('data-showing', 'default')
  await desk.keyboard.press('Escape')
  await expect(area(desk).locator('[data-showing]')).toHaveAttribute('data-showing', 'default')

  const address = await area(desk).locator('[data-showing] img').last().getAttribute('src')
  const broken = await visit(browser, '/not-a-page')
  // the picture in every size the website may ask for
  const folder = address!.slice(0, address!.lastIndexOf('/'))
  await broken.route((url) => url.href.startsWith(folder), (r) => r.abort())
  await broken.goto(new URL('/services', broken.url()).href)
  const pill = area(broken).getByRole('button', { name: 'Spotify Activations' })
  await pill.scrollIntoViewIfNeeded()
  await pill.hover()
  await broken.waitForTimeout(600)
  await expect(area(broken).locator('[data-showing]')).toHaveAttribute('data-showing', 'default')
})

test('related work can be renamed, moved, switched off and removed', async ({ page }) => {
  await signIn(page)
  await page.goto(`${ADMIN}/content/services/related-work`)
  await page.getByRole('button', { name: new RegExp(BTL) }).click()
  const last = items(page).last()
  await expect(last.getByLabel('Title')).toHaveValue('Spotify Activations')
  await last.getByLabel('Title').fill('Spotify Tour')
  await last.getByRole('button', { name: /^Move|^Reorder|drag/i }).first().focus()
  await page.keyboard.press('Space')
  await page.waitForTimeout(300)
  await page.keyboard.press('ArrowUp')
  await page.waitForTimeout(300)
  await page.keyboard.press('Space')
  await expect(last.getByLabel('Title')).not.toHaveValue('Spotify Tour')
  await last.getByRole('switch').click()
  const off = await last.getByLabel('Title').inputValue()
  await publish(page)
  const titles = (await live(page)).map((r) => r.title)
  expect(titles.at(-1)).toBe('Spotify Tour')
  expect(titles).not.toContain(off)

  await page.getByRole('button', { name: 'Remove Spotify Tour' }).click()
  await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Remove' }).click()
  await publish(page)
  expect((await live(page)).map((r) => r.title)).not.toContain('Spotify Tour')
})
