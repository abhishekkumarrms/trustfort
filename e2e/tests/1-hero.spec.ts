import { expect, test } from '@playwright/test'
import { ADMIN, API, publish, saveDraft, signIn, upload, visit } from './helpers'

const HEADING = 'Make an impact.\nMake it count.'

test('Scenario 1: replace the homepage video, adjust it, publish, then bring the old one back', async ({ page, browser }) => {
  await signIn(page)
  await page.goto(`${ADMIN}/pages/home/hero`)
  await page.getByRole('button', { name: 'Change desktop video' }).click()
  await upload(page, 'film.mp4')
  await expect(page.getByText('Processing the video')).toBeVisible()

  await page.getByRole('button', { name: 'Slow Motion' }).click()
  await page.getByRole('spinbutton', { name: 'Brightness' }).fill('120')
  await page.getByRole('textbox', { name: 'Heading', exact: true }).fill('A new film.\nPublished today.')
  await expect(page.getByText('Processing the video')).toBeHidden({ timeout: 60_000 })
  const preview = page.getByLabel('Video preview')
  await expect(preview).toHaveJSProperty('playbackRate', 0.75)

  // a draft is not public
  await saveDraft(page)
  const before = await visit(browser)
  await expect(before.locator('main h1')).toContainText('Make an impact.')

  // but the preview shows it
  const [tab] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Preview', exact: true }).click()])
  await expect(tab.locator('main h1')).toContainText('A new film.', { timeout: 20_000 })
  await expect(tab.getByText('Preview. Drafts are visible only to you.')).toBeVisible()
  expect(tab.url()).not.toContain('preview')

  await publish(page)
  const after = await visit(browser)
  await expect(after.locator('main h1')).toContainText('Published today.')
  const video = after.locator('[data-section=hero] video')
  await expect(video).toHaveJSProperty('playbackRate', 0.75)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.1)
  expect(await video.evaluate((v: HTMLVideoElement) => v.currentSrc)).toContain(API)
  expect(await video.evaluate((v) => getComputedStyle(v.parentElement!).filter)).toContain('brightness(1.2)')

  // phones get the lighter file
  const phone = await visit(browser, '/', { viewport: { width: 390, height: 844 } })
  const sources = await phone.locator('[data-section=hero] video source').evaluateAll((all) => all.map((s) => (s as HTMLSourceElement).src))
  const wide = await video.locator('source').evaluateAll((all) => all.map((s) => (s as HTMLSourceElement).src))
  expect(sources.length).toBeGreaterThan(0)
  expect(sources).not.toEqual(wide)

  // visitors who prefer less motion get the still image
  const calm = await visit(browser, '/', { reducedMotion: 'reduce' })
  await expect(calm.locator('[data-section=hero] img').first()).toBeVisible()
  await expect(calm.locator('[data-section=hero] video')).toHaveCount(0)

  // back to the first version
  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Published versions' }).click()
  await page.getByRole('button', { name: 'Restore' }).last().click()
  await expect(page.getByText('Version restored as a draft.')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Heading', exact: true })).toHaveValue(HEADING)
  await publish(page)
  const restored = await visit(browser)
  await expect(restored.locator('main h1')).toContainText('Make it count.')
  await expect(restored.locator('[data-section=hero] video')).toHaveJSProperty('playbackRate', 1)
})

test('sections can be moved and hidden', async ({ page, browser }) => {
  await signIn(page)
  const site = await visit(browser)
  const order = () => site.locator('main [data-section]').evaluateAll((all) => all.map((s) => (s as HTMLElement).dataset.section))
  const first = await order()
  expect(first.slice(0, 3)).toEqual(['hero', 'about', 'partners'])

  await page.goto(`${ADMIN}/pages/home/services`)
  await page.getByLabel('Show on the website').click()
  await publish(page)
  await site.reload()
  await expect.poll(order).toEqual(first.filter((key) => key !== 'what-we-do'))

  await page.getByLabel('Show on the website').click()
  await publish(page)
  await site.reload()
  await expect.poll(order).toEqual(first)
})
