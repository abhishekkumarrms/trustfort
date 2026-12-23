import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import { ADMIN, API, SITE, TMP, USER } from '../stack/env.mjs'

export { ADMIN, API, SITE, USER }
export const file = (name: string) => `${TMP}/files/${name}`

export async function signIn(page: Page, user = USER) {
  await page.goto(`${ADMIN}/login`)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).not.toHaveURL(/login/)
}

/** The public website as a visitor sees it, past the opening animation. */
export async function visit(browser: Browser, path = '/', options: BrowserContextOptions = {}) {
  const context = await browser.newContext(options)
  await context.addInitScript(() => sessionStorage.setItem('preloaderPlayed', 'true'))
  const page = await context.newPage()
  await page.goto(SITE + path)
  await expect(page.locator('main h1').first()).toBeVisible()
  return page
}

export const publish = async (page: Page) => {
  const button = page.getByRole('button', { name: 'Publish', exact: true })
  const [answer] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/publish') && r.request().method() === 'POST'), button.click()])
  expect(answer.status()).toBe(200)
  await expect(page.getByText('Changes are live.').first()).toBeVisible()
  await expect(button).toBeDisabled()
}

export const saveDraft = async (page: Page) => {
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByText('Draft saved.')).toBeVisible()
}

/** Uploads into the open "Choose …" window. One file is used straight away; several are added together. */
export async function upload(page: Page, ...names: string[]) {
  return uploadTo(page, names.length > 1, names)
}

/** The same, for a window that takes several files even when one is chosen. */
export async function uploadTo(page: Page, several: boolean, names: string[]) {
  const dialog = page.getByRole('dialog').filter({ hasText: /Choose (an image|a video|files)/ })
  await dialog.locator('input[type=file]').setInputFiles(names.map(file))
  if (several) {
    await expect(dialog.getByText(new RegExp(`^${names.length} of`))).toBeVisible({ timeout: 30_000 })
    await dialog.getByRole('button', { name: 'Add', exact: true }).click()
  }
  await expect(dialog).toBeHidden({ timeout: 30_000 })
}
