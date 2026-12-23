import { expect, test } from '@playwright/test'
import { ADMIN, publish, signIn, upload, visit } from './helpers'

const NAMES = ['Aster', 'Birch', 'Cedar']

test('Scenario 3: add three client logos to the real strip', async ({ page, browser }) => {
  await signIn(page)
  await page.goto(`${ADMIN}/pages/home/client-logos`)
  const rows = page.getByRole('switch', { name: /^Show (?!on the website)/ })
  await expect(rows.first()).toBeVisible()
  const before = await rows.count()

  for (const name of NAMES) {
    await page.getByRole('button', { name: 'Add logo' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Add logo' })
    await dialog.getByLabel('Company name').fill(name)
    await dialog.getByRole('button', { name: 'Choose logo' }).click()
    await upload(page, `${name}.svg`)
    if (name !== 'Cedar') await dialog.getByRole('switch').click()
    await dialog.getByRole('button', { name: 'Add logo' }).click()
    await expect(dialog).toBeHidden()
  }
  await expect(rows).toHaveCount(before + 3)

  // a logo without permission cannot go live
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Cedar' }).getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'Edit Cedar' }).click()
  await page.getByRole('dialog', { name: 'Edit logo' }).getByRole('switch').click()
  await page.getByRole('dialog', { name: 'Edit logo' }).getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await publish(page)

  const site = await visit(browser)
  const strip = site.locator('main [data-section=partners]')
  await strip.scrollIntoViewIfNeeded()
  const names = await strip.locator('ul li').allTextContents()
  for (const name of NAMES) expect(names.filter((n) => n.trim() === name)).toHaveLength(1)
  expect(new Set(names).size).toBe(names.length)
  const aster = strip.locator('[data-partner=Aster] img').first()
  const src = await aster.getAttribute('src')
  const svg = await (await site.request.get(src!)).text()
  expect(svg).toContain('<svg')
  expect(svg).not.toMatch(/script|onload/i)

  // the strip moves
  const left = () => aster.evaluate((el) => el.getBoundingClientRect().left)
  const start = await left()
  await expect.poll(left).not.toBe(start)
})
