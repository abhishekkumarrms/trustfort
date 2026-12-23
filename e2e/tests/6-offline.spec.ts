import { expect, test } from '@playwright/test'
import { API, visit } from './helpers'

// runs first, while every page still has its starting content
for (const path of ['/about', '/services', '/works', '/infrastructure', '/contact'])
  test(`${path} looks the same when the API cannot be reached`, async ({ browser }) => {
    const read = async (offline: boolean) => {
      const page = await visit(browser, '/not-a-page', { reducedMotion: 'reduce' })
      const problems: string[] = []
      page.on('pageerror', (e) => problems.push(String(e)))
      if (offline) await page.context().route(`${API}/**`, (r) => r.abort())
      await page.evaluate(() => localStorage.clear())
      await page.goto(new URL(path, page.url()).href)
      await expect(page.locator('main h1').first()).toBeVisible()
      const seen = await page.evaluate(() => ({
        title: document.title,
        text: document.body.innerText.replace(/\s+/g, ' '),
        images: document.querySelectorAll('main img').length,
      }))
      expect(problems).toEqual([])
      return seen
    }
    const [online, offline] = await Promise.all([read(false), read(true)])
    expect(offline).toEqual(online)
  })
