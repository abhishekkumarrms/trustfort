import { expect, test } from '@playwright/test'
import { ADMIN, publish, signIn, upload, visit } from './helpers'

test('Scenario 2: five photographs, 3500 ms, fade, in the real handover section', async ({ page, browser }) => {
  await signIn(page)
  await page.goto(`${ADMIN}/pages/home/photo-carousel`)
  await expect(page.getByText('1 of 5', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Remove photograph 1' }).click()
  await page.getByRole('button', { name: 'Add photographs' }).click()
  await upload(page, ...[1, 2, 3, 4, 5].map((i) => `photo-${i}.jpg`))
  await expect(page.getByText('5 of 5', { exact: true })).toBeVisible()
  // five is the most
  await expect(page.getByRole('button', { name: 'Add photographs' })).toHaveCount(0)
  for (let i = 1; i <= 5; i++) await page.getByRole('listitem').filter({ has: page.getByRole('button', { name: `Remove photograph ${i}` }) }).getByRole('textbox').fill(`Photograph number ${i}`)
  await expect(page.getByRole('spinbutton', { name: 'Time per photograph' })).toHaveValue('3500')
  await page.getByLabel('Transition', { exact: true }).selectOption('fade')
  await publish(page)

  const site = await visit(browser)
  const show = site.locator('[data-section=handover] [data-slide]')
  await show.scrollIntoViewIfNeeded()
  await expect(show.locator('figure')).toHaveCount(5)
  await expect(show.getByRole('img', { name: 'Photograph number 1' })).toBeVisible()

  // each photograph rests for 3.5 seconds, then the fade runs
  const changes = await show.evaluate(
    (el) =>
      new Promise<{ at: string; time: number; height: number }[]>((done) => {
        const seen: { at: string; time: number; height: number }[] = []
        new MutationObserver(() => {
          const at = (el as HTMLElement).dataset.slide!
          if (seen.at(-1)?.at === at) return
          seen.push({ at, time: performance.now(), height: document.documentElement.scrollHeight })
          if (seen.length === 6) done(seen)
        }).observe(el, { attributes: true, attributeFilter: ['data-slide'] })
      }),
  )
  expect(changes.map((c) => c.at)).toEqual(['1', '2', '3', '4', '0', '1']) // goes round
  for (let i = 1; i < changes.length; i++) {
    const gap = changes[i].time - changes[i - 1].time
    expect(gap).toBeGreaterThan(3500)
    expect(gap).toBeLessThan(3500 + 2000)
  }
  expect(new Set(changes.map((c) => c.height)).size).toBe(1) // nothing on the page moves

  await show.getByRole('button', { name: 'Pause slideshow' }).click()
  const at = await show.getAttribute('data-slide')
  await site.waitForTimeout(4500)
  await expect(show).toHaveAttribute('data-slide', at!)
  await show.getByRole('button', { name: 'Next photograph' }).click()
  await expect(show).toHaveAttribute('data-slide', String((Number(at) + 1) % 5))

  // nothing moves by itself for visitors who prefer less motion
  const calm = await visit(browser, '/', { reducedMotion: 'reduce' })
  const still = calm.locator('[data-section=handover] [data-slide]')
  await still.scrollIntoViewIfNeeded()
  await calm.waitForTimeout(4500)
  await expect(still).toHaveAttribute('data-slide', '0')
  await expect(still.getByRole('button', { name: 'Next photograph' })).toBeVisible()
})

test('a swipe changes the photograph on a phone', async ({ browser }) => {
  const site = await visit(browser, '/', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  expect(await site.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const show = site.locator('[data-section=handover] [data-slide]')
  await show.scrollIntoViewIfNeeded()
  const count = await show.locator('figure').count()
  test.skip(count < 2, 'needs the photographs from the test above')
  const before = Number(await show.getAttribute('data-slide'))
  await show.evaluate((el) => {
    const at = (type: string, clientX: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', clientX, clientY: 400 }))
    at('pointerdown', 300)
    at('pointerup', 120)
  })
  await expect(show).toHaveAttribute('data-slide', String((before + 1) % count))
})
