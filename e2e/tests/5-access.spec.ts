import { expect, test } from '@playwright/test'
import { ADMIN, API, SITE, file, signIn, visit } from './helpers'

test('Scenario 5: an author can write but not publish, in the panel and in the API', async ({ page, browser }) => {
  await signIn(page)
  await page.goto(`${ADMIN}/users`)
  await page.getByRole('button', { name: 'New user' }).click()
  const dialog = page.getByRole('dialog', { name: 'New user' })
  await dialog.getByLabel('Name').fill('Asha')
  await dialog.getByLabel('Email').fill('asha@example.com')
  await dialog.getByLabel('Role').selectOption({ label: 'Author' })
  await dialog.getByLabel('First password').fill('first password 1')
  await dialog.getByRole('button', { name: 'Add user' }).click()
  await expect(page.getByText('User added.')).toBeVisible()

  const editor = await (await browser.newContext()).newPage()
  await signIn(editor, { email: 'asha@example.com', password: 'first password 1' })
  await expect(editor).toHaveURL(/password/)
  await editor.getByLabel('Current password').fill('first password 1')
  await editor.getByLabel('New password', { exact: true }).fill('second password 2')
  await editor.getByLabel('Repeat new password').fill('second password 2')
  await editor.locator('button[type=submit]').click()
  await expect(editor).not.toHaveURL(/password/)
  await expect(editor.getByRole('link', { name: 'Articles', exact: true })).toBeVisible()
  await expect(editor.getByRole('link', { name: 'Users' })).toHaveCount(0)

  // the API refuses the same things, whatever the panel shows
  const me = await (await editor.request.get(`${API}/api/v1/admin/auth/me`)).json()
  const headers = { 'X-CSRF-Token': me.csrf_token, Origin: ADMIN }
  expect((await editor.request.get(`${API}/api/v1/admin/users`)).status()).toBe(403)
  const made = await editor.request.post(`${API}/api/v1/admin/articles`, { headers, data: { data: { title: 'By Asha', body: '<p>Text</p>' } } })
  expect(made.ok()).toBe(true)
  const { id } = await made.json()
  expect((await editor.request.post(`${API}/api/v1/admin/articles/${id}/publish`, { headers, data: {} })).status()).toBe(403)
  expect((await editor.request.post(`${API}/api/v1/admin/articles`, { headers: { Origin: ADMIN }, data: { data: {} } })).status()).toBe(403) // no CSRF token

  await editor.goto(`${ADMIN}/content/articles/${id}`)
  await expect(editor.getByRole('button', { name: 'Save draft' })).toBeVisible()
  await expect(editor.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0)
})

test('an application with a CV is stored, private, and shown in the panel', async ({ page, browser, request }) => {
  const site = await visit(browser, '/contact?path=career')
  await site.getByRole('tab').nth(2).click()
  const form = site.locator('form').filter({ has: site.getByRole('button', { name: 'Submit Career Application' }) })
  for (const [label, value] of Object.entries({ 'Full name': 'Ravi Verma', 'Mobile number': '+91 90000 00000', 'Email address': 'ravi@example.com', 'Current city': 'Lucknow', 'Short introduction': 'I run event operations.' }))
    await form.getByLabel(label).fill(value)
  await form.getByLabel('Department').selectOption('Event Operations')
  await form.locator('input[type=file]').setInputFiles(file('cv.pdf'))
  await form.getByRole('checkbox').check()

  // while the API is unreachable nothing is called sent, and the answers stay
  await site.route('**/forms/career/submit', (r) => r.abort())
  await site.waitForTimeout(2100)
  await form.getByRole('button', { name: /Submit/ }).click()
  await expect(form.getByText(/could not be sent/)).toBeVisible()
  await expect(form.getByLabel('Full name')).toHaveValue('Ravi Verma')
  await site.unroute('**/forms/career/submit')

  await form.getByRole('button', { name: /Submit/ }).click()
  await expect(form.getByText(/Your reference is/)).toBeVisible()
  await expect(form.getByLabel('Full name')).toHaveValue('')

  await signIn(page)
  await page.goto(`${ADMIN}/enquiries/career`)
  await page.getByText('Ravi Verma').first().click()
  await expect(page.getByText('I run event operations.')).toBeVisible()
  const list = await (await page.request.get(`${API}/api/v1/admin/enquiries?kind=career`)).json()
  const detail = await (await page.request.get(`${API}/api/v1/admin/enquiries/${list.items[0].id}`)).json()
  const path = `${API}/api/v1/admin/enquiries/${list.items[0].id}/files/${detail.files[0].id}`
  expect((await page.request.get(path)).status()).toBe(200)
  expect((await request.get(path)).status()).toBe(401)
})

test('website routes: real 404s, and Back during a page change', async ({ browser, request }) => {
  for (const path of ['/nothing-here', '/works/not-a-project', '/articles/nope', '/privacy']) expect((await request.get(SITE + path)).status(), path).toBe(404)
  for (const path of ['/', '/about', '/services', '/works', '/works/concert-stage', '/infrastructure', '/clients', '/contact', '/articles']) expect((await request.get(SITE + path)).status(), path).toBe(200)
  const site = await visit(browser, '/works/not-a-project')
  await expect(site.getByRole('heading', { name: 'Page not found.' })).toBeVisible()

  await site.goto(`${SITE}/services`)
  await site.getByRole('navigation').getByRole('link', { name: 'Clients' }).first().click()
  await site.waitForTimeout(150)
  await site.goBack()
  await site.waitForTimeout(2500)
  await expect(site.getByRole('heading', { level: 1 })).toContainText('Five focused services.')
  await site.getByRole('navigation').getByRole('link', { name: 'Work', exact: true }).first().click()
  await expect(site.getByRole('heading', { level: 1 })).toContainText('Work that people')
  await expect(site).toHaveTitle(/Work/i)
})
