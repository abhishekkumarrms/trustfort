import { expect, test, type Page } from '@playwright/test'
import { ADMIN, API, file, publish, saveDraft, signIn, visit } from './helpers'

test.describe.configure({ mode: 'serial' })

const open = async (page: Page, name: string) => {
  await page.goto(`${ADMIN}/forms`)
  await page.getByRole('link', { name: new RegExp(`^${name}`) }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}
const labels = async (page: Page, slug = 'project') => ((await (await page.request.get(`${API}/api/v1/public/forms/${slug}`)).json()).fields as { label: string }[]).map((f) => f.label)
const addField = async (page: Page, type: string, label: string) => {
  await page.getByRole('button', { name: 'Add field' }).click()
  await page.getByRole('menuitem', { name: type }).click()
  await page.getByRole('textbox', { name: 'Label', exact: true }).fill(label)
}

test('Scenario B: "Event Location" is added, previewed, published and answered', async ({ page, browser }) => {
  await signIn(page)
  await open(page, 'Project Enquiry')
  await addField(page, 'Dropdown', 'Event Location')

  // publishing explains what is missing, and changes nothing
  const before = await labels(page)
  const [refused] = await Promise.all([page.waitForResponse((r) => r.url().includes('/forms/') && r.request().method() !== 'GET' && !r.ok()), page.getByRole('button', { name: 'Publish', exact: true }).click()])
  expect(refused.status()).toBe(422)
  await expect(page.locator('main [role=alert]').first()).toBeVisible()
  expect(await labels(page)).toEqual(before)

  for (const [i, option] of ['Lucknow', 'Outside Lucknow'].entries()) {
    await page.getByRole('button', { name: 'Add option' }).click()
    await page.getByRole('textbox', { name: `Options ${i + 1}` }).fill(option)
  }
  await page.getByRole('switch', { name: 'Required' }).click()

  // a second field that depends on the first
  await addField(page, 'Short text', 'Which city')
  await page.getByRole('button', { name: 'Add condition' }).click()
  await page.getByRole('combobox', { name: 'Field', exact: true }).selectOption({ label: 'Event Location' })
  await page.getByRole('combobox', { name: 'Value', exact: true }).selectOption('Outside Lucknow')

  const preview = page.frameLocator('iframe[title="Form preview"]')
  await expect(preview.getByLabel('Which city')).toHaveCount(0)
  await preview.getByLabel(/Event Location/).selectOption('Outside Lucknow')
  await expect(preview.getByLabel('Which city')).toBeVisible()

  // required or optional, straight from the list
  await page.getByRole('button', { name: 'Required: Project city' }).click()
  await expect(page.getByRole('button', { name: 'Optional: Project city' })).toBeVisible()
  await expect(preview.getByLabel(/Project city/)).not.toHaveAttribute('required')

  await saveDraft(page)
  expect(await labels(page)).toEqual(before) // a draft stays private
  await publish(page)
  expect(await labels(page)).toEqual([...before, 'Event Location', 'Which city'])

  const site = await visit(browser, '/contact')
  const form = site.locator('form').filter({ has: site.getByRole('button', { name: 'Submit project enquiry' }) })
  for (const [label, value] of Object.entries({ 'Full name': 'Meera Rao', 'Company / organisation': 'Aster', 'Work email': 'meera@example.com', 'Mobile / WhatsApp': '+91 90000 00001', 'Project brief': 'A dealer meet for 200 people.' }))
    await form.getByLabel(label).fill(value)
  await form.getByLabel(/Project type/).selectOption({ index: 1 })
  await form.getByRole('checkbox').check()
  await site.waitForTimeout(2100)
  await form.getByRole('button', { name: 'Submit project enquiry' }).click()
  await expect(form.getByText(/Your reference is/)).toHaveCount(0) // the new field is required
  await form.getByLabel(/Event Location/).selectOption('Outside Lucknow')
  await form.getByLabel('Which city').fill('Varanasi')
  await form.getByRole('button', { name: 'Submit project enquiry' }).click()
  await expect(form.getByText(/Your reference is/)).toBeVisible()

  // Guided Contact asks the same new questions
  const guided = await visit(browser, '/contact/guided')
  const config = await (await page.request.get(`${API}/api/v1/public/forms/project`)).json()
  await guided.getByRole('button', { name: new RegExp(config.title, 'i') }).first().click()
  for (let i = 0; i < 20 && !(await guided.getByText('Event Location').first().isVisible()); i++) {
    const main = guided.locator('main')
    for (const input of await main.locator('input:visible:not([type=file]):not([type=checkbox]):not([type=radio]), textarea:visible').all()) {
      const type = await input.getAttribute('type')
      if (type !== 'date') await input.fill(type === 'email' ? 'meera@example.com' : type === 'tel' ? '+91 90000 00001' : 'Meera')
    }
    const choice = main.locator('button[aria-pressed], [role=radio], label:has(input[type=radio])').first()
    const next = main.getByRole('button', { name: /Continue|Next|Skip/ }).first()
    if (await choice.isVisible()) await choice.click()
    if (await next.isVisible().catch(() => false)) await next.click({ timeout: 2000 }).catch(() => {})
    await guided.waitForTimeout(700)
  }
  await expect(guided.getByText('Event Location').first()).toBeVisible()
})

test('Scenario C: a removed field leaves the website and stays in old enquiries', async ({ page, browser }) => {
  await signIn(page)
  await open(page, 'Project Enquiry')
  for (const label of ['Which city', 'Event Location']) {
    await page.getByRole('button', { name: `Delete ${label}` }).click()
    await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByRole('button', { name: `Delete ${label}` })).toHaveCount(0)
  }
  await publish(page)
  expect(await labels(page)).not.toContain('Event Location')
  const site = await visit(browser, '/contact')
  await expect(site.getByLabel(/Full name/).first()).toBeVisible()
  await expect(site.getByLabel(/Event Location/)).toHaveCount(0)

  await page.goto(`${ADMIN}/enquiries/project`)
  await page.getByText('Meera Rao').first().click()
  await expect(page.getByText('Event Location')).toBeVisible()
  await expect(page.getByText('Outside Lucknow')).toBeVisible()
  await expect(page.getByText('Varanasi')).toBeVisible()

  // the version before this one can be brought back, as a draft first
  await open(page, 'Project Enquiry')
  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Published versions' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Restore' }).nth(1).click()
  await expect(page.getByRole('button', { name: 'Delete Event Location' })).toBeVisible()
  expect(await labels(page)).not.toContain('Event Location')
})

test('a new form reaches the website, and only its own files are accepted', async ({ page, browser, request }) => {
  await signIn(page)
  await page.goto(`${ADMIN}/forms`)
  await page.getByRole('button', { name: 'New form' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill('Press Enquiry')
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Press Enquiry' })).toBeVisible()
  const id = page.url().split('/').at(-1)
  expect((await request.get(`${API}/api/v1/public/forms/press-enquiry`)).status()).toBe(404)
  await addField(page, 'Short text', 'Publication')
  await addField(page, 'File upload', 'Press card')
  for (const name of ['JPG', 'JPEG', 'PNG']) {
    const type = page.getByRole('button', { name, exact: true })
    if ((await type.getAttribute('aria-pressed')) === 'true') await type.click()
  }
  await page.getByText('Text', { exact: true }).click()
  for (const [label, value] of Object.entries({ 'Tab name': 'Press', Heading: 'Talk to us.', Button: 'Send press enquiry', 'Consent text': 'I agree to be contacted.' })) await page.getByLabel(label, { exact: true }).fill(value)
  await publish(page)

  const site = await visit(browser, '/contact')
  await site.getByRole('tab', { name: 'Press' }).click()
  const form = site.locator('form').filter({ has: site.getByRole('button', { name: 'Send press enquiry' }) })
  await form.getByLabel('Publication').fill('The Daily')
  await form.locator('input[type=file]').setInputFiles(file('photo-1.jpg'))
  expect(await form.locator('input[type=file]').evaluate((i: HTMLInputElement) => i.validationMessage)).toContain('not an accepted') // shown by the browser, and stops sending

  // the API refuses it as well, and a type that is never safe cannot be chosen
  const shape = await (await request.get(`${API}/api/v1/public/forms/press-enquiry`)).json()
  const card = shape.fields.find((f: { type: string }) => f.type === 'file')
  const send = (name: string, text: string) =>
    request.post(`${API}/api/v1/public/forms/press-enquiry/submit`, {
      headers: { Origin: new URL(site.url()).origin },
      multipart: { publication: 'The Daily', consent: 'true', elapsed_ms: '9000', form_version: String(shape.version), [card.key]: { name, mimeType: 'application/pdf', buffer: Buffer.from(text) } },
    })
  expect((await send('card.jpg', 'x')).status()).toBe(422)
  expect((await send('card.pdf', 'not really a pdf')).status()).toBe(422)

  const me = await (await page.request.get(`${API}/api/v1/admin/auth/me`)).json()
  const headers = { 'X-CSRF-Token': me.csrf_token, Origin: ADMIN }
  const detail = await (await page.request.get(`${API}/api/v1/admin/forms/${id}`)).json()
  const unsafe = structuredClone(detail.data)
  unsafe.fields.find((f: { type: string }) => f.type === 'file').validation.accept = ['.exe']
  expect((await page.request.put(`${API}/api/v1/admin/forms/${id}`, { headers, data: { data: unsafe, version: detail.version } })).status()).toBe(422)

  // an editor without the form permissions cannot open or change it
  await page.request.post(`${API}/api/v1/admin/users`, { headers, data: { name: 'Nia', email: 'nia@example.com', role: 'author', password: 'first password 1' } })
  const other = await (await browser.newContext()).newPage()
  await signIn(other, { email: 'nia@example.com', password: 'first password 1' })
  expect((await other.request.get(`${API}/api/v1/admin/forms/${id}`)).status()).toBe(403)
})
