import path from 'node:path'
import { test as base, chromium } from '@playwright/test'

const EXTENSION_PATH = path.resolve(__dirname, '..')

export const test = base.extend({
  context: async ({ baseURL }, use) => {
    const context = await chromium.launchPersistentContext('', {
      baseURL,
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`
      ]
    })
    await use(context)
    await context.close()
  },

  site: async ({ context }, use) => {
    const site = { body: '<h1>Results</h1>' }
    await context.route('https://site.test/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: site.body })
    )
    await use(site)
  },

  optionsUrl: async ({ context }, use) => {
    const page = await context.newPage()
    await page.goto('chrome://extensions')
    const id = await page.locator('extensions-item').getAttribute('id')
    await page.close()
    await use(`chrome-extension://${id}/options.html`)
  }
})

export { expect } from '@playwright/test'
