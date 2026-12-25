import { test, expect } from './fixtures'

const SITE = 'https://site.test'

async function savePatterns (page, optionsUrl, patterns) {
  await page.goto(optionsUrl)
  await page.getByLabel('Custom patterns').fill(JSON.stringify(patterns))
  await page.getByRole('button', { name: 'Save Settings' }).click()
}

test.describe('arrow key navigation', () => {
  test.use({ baseURL: SITE })

  for (const { from, next, previous } of [
    { from: '/blog/page/2', next: '/blog/page/3', previous: '/blog/page/1' },
    { from: '/blog/pages/2', next: '/blog/pages/3', previous: '/blog/pages/1' },
    { from: '/search?q=cats&page=2', next: '/search?q=cats&page=3', previous: '/search?q=cats&page=1' },
    { from: '/search?pages=2', next: '/search?pages=3', previous: '/search?pages=1' },
    { from: '/forum?p=2', next: '/forum?p=3', previous: '/forum?p=1' }
  ]) {
    test(`moves to the next and previous page from ${from}`, async ({ page, site }) => {
      await page.goto(from)
      await page.keyboard.press('ArrowRight')
      await expect(page).toHaveURL(next)

      await page.goto(from)
      await page.keyboard.press('ArrowLeft')
      await expect(page).toHaveURL(previous)
    })
  }

  test('stays on the first page when going back', async ({ page, site }) => {
    await page.goto('/blog/page/1')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowRight')
    await expect(page).toHaveURL('/blog/page/2')
  })
})

test.describe('site controls', () => {
  test.use({ baseURL: SITE })

  for (const [name, control] of [
    ['next page button', '<button aria-label="Next page">Next</button>'],
    ['next button inside pagination', '<nav><button aria-label="Next">Next</button></nav>'],
    ['numbered page button', '<button aria-label="Page 3">3</button>'],
    ['link to the target page', '<a href="/blog/page/3">3</a>']
  ]) {
    test(`uses the ${name} without reloading the page`, async ({ page, site }) => {
      site.body = `
        ${control}
        <output></output>
        <script>
          document.querySelector('button, a').addEventListener('click', (event) => {
            event.preventDefault()
            history.pushState(null, '', '/blog/page/3')
            document.querySelector('output').value = 'Loaded in place'
          })
        </script>
      `
      await page.goto('/blog/page/2')
      await page.keyboard.press('ArrowRight')
      await expect(page.getByText('Loaded in place')).toBeVisible()
      await expect(page).toHaveURL('/blog/page/3')
    })
  }

  for (const [name, control] of [
    ['button that acts on a page', '<button aria-label="Delete page 3">Delete</button>'],
    ['carousel next button', '<button aria-label="Next">Next slide</button>'],
    ['link to another section', '<a href="/shop/page/3">Shop</a>'],
    ['link to another site', '<a href="https://other.test/blog/page/3">Other</a>']
  ]) {
    test(`ignores a ${name}`, async ({ page, site }) => {
      site.body = control
      await page.goto('/blog/page/2')
      await page.keyboard.press('ArrowRight')
      await expect(page).toHaveURL('/blog/page/3')
    })
  }
})

test.describe('arrow keys meant for something else', () => {
  test.use({ baseURL: SITE })

  const COUNTER = `
    <h1>Results</h1>
    <button aria-label="Next page" onclick="document.querySelector('output').value++">Next</button>
    <output>0</output>
  `

  for (const modifier of ['Alt', 'Control', 'Meta', 'Shift']) {
    test(`ignores ${modifier} shortcuts`, async ({ page, site }) => {
      site.body = COUNTER
      await page.goto('/blog/page/2')
      await page.keyboard.press(`${modifier}+ArrowRight`)
      await expect(page.locator('output')).toHaveText('0')
      await page.keyboard.press('ArrowRight')
      await expect(page.locator('output')).toHaveText('1')
    })
  }

  for (const [name, selector, control] of [
    ['text input', 'input', '<input>'],
    ['input inside a web component', 'input', '<div><template shadowrootmode="open"><input></template></div>'],
    ['rich text editor', '[contenteditable]', '<div contenteditable>Draft</div>'],
    ['dropdown', 'select', '<select><option>A</option><option>B</option></select>'],
    ['video player', 'video', '<video controls tabindex="0"></video>']
  ]) {
    test(`ignores keys pressed in a ${name}`, async ({ page, site }) => {
      site.body = COUNTER + control
      await page.goto('/blog/page/2')
      await page.locator(selector).focus()
      await page.keyboard.press('ArrowRight')
      await expect(page.locator('output')).toHaveText('0')
      await page.getByRole('heading').click()
      await page.keyboard.press('ArrowRight')
      await expect(page.locator('output')).toHaveText('1')
    })
  }

  test('ignores keys the site already handled', async ({ page, site }) => {
    site.body = `${COUNTER}
      <script>
        window.addEventListener('load', () => {
          document.addEventListener('keydown', (event) => event.preventDefault(), { once: true })
        })
      </script>
    `
    await page.goto('/blog/page/2')
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('output')).toHaveText('0')
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('output')).toHaveText('1')
  })
})

test.describe('custom patterns', () => {
  test('a saved pattern applies to open tabs', async ({ page, context, site, optionsUrl }) => {
    await page.goto(`${SITE}/thread/456/2`)
    const options = await context.newPage()
    await savePatterns(options, optionsUrl, [{ pattern: '/thread/\\d+/(\\d+)' }])
    await expect(options.getByText('Settings saved successfully!')).toBeVisible()

    await page.bringToFront()
    await expect(async () => {
      await page.keyboard.press('ArrowRight')
      await expect(page).toHaveURL(`${SITE}/thread/456/3`, { timeout: 1000 })
    }).toPass({ timeout: 10000 })
  })

  test('a saved pattern is kept until it is reset', async ({ page, optionsUrl }) => {
    const patterns = [{ pattern: '[?&]pg=(\\d+)' }]
    await savePatterns(page, optionsUrl, patterns)
    await expect(page.getByText('Settings saved successfully!')).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Custom patterns')).toHaveValue(JSON.stringify(patterns))

    await page.getByRole('button', { name: 'Reset to Default' }).click()
    await expect(page.getByText('Settings reset to default')).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Custom patterns')).toHaveValue('')
  })

  for (const [name, pattern] of [
    ['a broken regex', '/offset/('],
    ['no capture group', '/offset/\\d+']
  ]) {
    test(`a pattern with ${name} is rejected and not saved`, async ({ page, optionsUrl }) => {
      await savePatterns(page, optionsUrl, [{ pattern }])
      await expect(page.getByRole('status')).toContainText('Invalid JSON or pattern format')
      await page.reload()
      await expect(page.getByLabel('Custom patterns')).toHaveValue('')
    })
  }

  test('an earlier message does not hide a newer one', async ({ page, optionsUrl }) => {
    await page.clock.install()
    await savePatterns(page, optionsUrl, [])
    await expect(page.getByText('Settings saved successfully!')).toBeVisible()
    await page.clock.runFor(2500)
    await page.getByLabel('Custom patterns').fill('{')
    await page.getByRole('button', { name: 'Save Settings' }).click()
    await page.clock.runFor(1000)
    await expect(page.getByText('Invalid JSON or pattern format')).toBeVisible()
  })
})
