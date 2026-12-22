import { expect, test } from '@playwright/test'

import { installFakePicker } from './support/installFakePicker'

test('the shell loads with no console errors and no outbound requests', async ({ page }) => {
  const consoleErrors: string[] = []
  const externalRequests: string[] = []

  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.hostname !== 'localhost' && url.protocol !== 'data:' && url.protocol !== 'blob:') {
      externalRequests.push(request.url())
    }
  })

  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'HAMDE' })).toBeVisible()
  await expect(page.getByText('Files never leave your device.')).toBeVisible()

  // A CSP violation surfaces as a console error, so this assertion also guards
  // the policy against library changes.
  expect(consoleErrors).toEqual([])
  expect(externalRequests).toEqual([])
})

test('the production CSP is present and forbids network access', async ({ page }) => {
  await page.goto('/')
  const policy = await page
    .locator('meta[http-equiv="content-security-policy" i]')
    .getAttribute('content')

  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("connect-src 'none'")
})

test('hovering the collapsed sidebar shows it over the editor until the pointer leaves', async ({ page }) => {
  await page.goto('/')
  const sidebar = page.getByRole('complementary', { name: 'Files' })
  const editor = page.locator('.shell__editor')
  const openFolder = page.getByRole('button', { name: 'Open Folder' })

  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  const editorLeft = (await editor.boundingBox())!.x
  await expect(openFolder).toBeHidden()

  await page.mouse.move(600, 300)
  await sidebar.hover({ position: { x: 20, y: 300 } })
  await expect(openFolder).toBeVisible()
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible()
  // Laid over the editor, which does not move.
  expect((await editor.boundingBox())!.x).toBe(editorLeft)

  await page.mouse.move(600, 300)
  await expect(openFolder).toBeHidden()
})

test('the hovering sidebar stays while a file is being named in it', async ({ page }) => {
  await installFakePicker(page, { 'note.md': '# Note\n' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open Folder' }).click()
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await page.mouse.move(600, 300)
  await page.getByRole('complementary', { name: 'Files' }).hover({ position: { x: 20, y: 300 } })

  await page.getByRole('button', { name: 'New file' }).click()
  await page.mouse.move(600, 300)
  await page.waitForTimeout(400)
  const field = page.getByRole('textbox', { name: 'New file name' })
  await expect(field).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'New file' })).toBeHidden()
})

test('on a phone the sidebar starts as a rail and opens over the editor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await installFakePicker(page, { 'note.md': '# Note\n' })
  await page.goto('/')
  const editor = page.locator('.shell__editor')
  expect((await editor.boundingBox())!.width).toBeGreaterThan(300)

  await page.getByRole('button', { name: 'Expand sidebar' }).click()
  await page.getByRole('button', { name: 'Open Folder' }).click()
  expect((await editor.boundingBox())!.width).toBeGreaterThan(300)

  // Opening a file is what it was opened for, so it gets out of the way.
  await page.getByRole('button', { name: 'note.md' }).click()
  await expect(page.getByRole('button', { name: 'note.md' })).toBeHidden()
  await expect(page.locator('.cm-content')).toContainText('# Note')

  await page.getByRole('button', { name: 'Expand sidebar' }).click()
  await page.mouse.click(370, 400)
  await expect(page.getByRole('button', { name: 'note.md' })).toBeHidden()
})

test('the status line sits under the editor, not over its text', async ({ page }) => {
  await installFakePicker(page, { 'note.md': '# Note\n' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open Folder' }).click()
  await page.getByRole('button', { name: 'note.md' }).click()

  const status = (await page.locator('.status').boundingBox())!
  const text = (await page.locator('.cm-scroller').boundingBox())!
  expect(text.y + text.height).toBeLessThanOrEqual(status.y)
})

test('the tab is titled after the open file', async ({ page }) => {
  await installFakePicker(page, { 'note.md': '# Note\n' })
  await page.goto('/')
  await expect(page).toHaveTitle("HAMDE — Here's Another Markdown Editor")

  await page.getByRole('button', { name: 'Open Folder' }).click()
  await page.getByRole('button', { name: 'note.md' }).click()
  await expect(page).toHaveTitle('note.md — HAMDE')

  await page.getByRole('button', { name: 'Close folder' }).click()
  await expect(page).toHaveTitle("HAMDE — Here's Another Markdown Editor")
})

test('the welcome dialog keeps the focus and closes on Escape', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: {
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:3000',
          localStorage: [
            { name: 'hamde:tour-done', value: '1' },
            { name: 'hamde:visits', value: '50' },
          ],
        },
      ],
    },
  })
  const page = await context.newPage()
  await page.goto('http://localhost:3000/')
  const welcome = page.getByRole('dialog', { name: 'HAMDE' })
  await expect(welcome.getByRole('button', { name: 'Accept' })).toBeFocused()

  await page.keyboard.press('Tab')
  await expect(page.locator('.shell__explorer :focus')).toHaveCount(0)

  await page.keyboard.press('Escape')
  await expect(welcome).toBeHidden()
  await context.close()
})
