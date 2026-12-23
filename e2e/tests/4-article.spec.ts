import { expect, test } from '@playwright/test'
import { ADMIN, SITE, publish, saveDraft, signIn, upload, visit } from './helpers'

test('Scenario 4: write, preview, publish, move and remove an article', async ({ page, browser, request }) => {
  await signIn(page)
  await page.goto(`${ADMIN}/content/articles/new`)
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Planning a pavilion')
  await page.locator('[role=textbox][contenteditable=true]').click()
  await page.keyboard.type('Start with the visitor, then plan the space around them.')
  await page.getByLabel('Summary').fill('What we check before drawing anything.')
  await page.getByRole('button', { name: 'Choose cover image' }).click()
  await upload(page, 'photo-1.jpg')
  await saveDraft(page)

  const url = `${SITE}/articles/planning-a-pavilion`
  expect((await request.get(url)).status()).toBe(404)
  const [tab] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Preview', exact: true }).click()])
  await expect(tab.getByRole('heading', { level: 1, name: 'Planning a pavilion' })).toBeVisible({ timeout: 20_000 })

  await publish(page)
  const site = await visit(browser, '/articles')
  await site.getByRole('link', { name: 'Planning a pavilion' }).click()
  await expect(site).toHaveURL(url)
  await expect(site.getByRole('heading', { level: 1, name: 'Planning a pavilion' })).toBeVisible()
  await expect(site.getByText('Start with the visitor')).toBeVisible()
  await expect(site).toHaveTitle(/Planning a pavilion/)

  // what a search engine or a link preview receives, without running any script
  const html = await (await request.get(url)).text()
  expect(html).toMatch(/<title>Planning a pavilion[^<]*<\/title>/)
  expect(html).toContain('content="What we check before drawing anything."')
  expect(html).toMatch(/<link rel="canonical" href="[^"]*\/articles\/planning-a-pavilion">/)
  expect(html).toMatch(/property="og:image" content="http:\/\/localhost:8200\/media\//)
  expect(html).toContain('"@type":"Article"')
  expect(await (await request.get(`${SITE}/sitemap.xml`)).text()).toContain('/articles/planning-a-pavilion')

  // a new address keeps the old one working
  await page.getByLabel('Web address').fill('pavilion-planning')
  await publish(page)
  const moved = await request.get(url, { maxRedirects: 0 })
  expect(moved.status()).toBe(301)
  expect(new URL(moved.headers().location, SITE).href).toBe(`${SITE}/articles/pavilion-planning`)

  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Unpublish' }).click()
  await expect(page.getByText('Removed from the website.')).toBeVisible()
  const gone = await request.get(`${SITE}/articles/pavilion-planning`)
  expect(gone.status()).toBe(404)
  expect(await gone.text()).toContain('noindex')
})
