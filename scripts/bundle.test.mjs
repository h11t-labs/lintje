/** A host loads the published entry and its chunks without Vite's source aliases. */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { checkRendered } from './rendered.mjs'
import { tagModules } from './entries.mjs'

const tags = [...tagModules('src').keys()]
const dist = new URL('../dist-elements/', import.meta.url)
const host = 'http://localhost/'
let browser

before(async () => {
  browser = await chromium.launch()
})
after(async () => browser?.close())

async function load(t, entry, markup = '') {
  // A registration left by another entry would hide a missing import.
  const page = await browser.newPage()
  t.after(() => page.close())
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  t.after(() => assert.deepEqual(errors, []))

  await page.route('**/*', (route) => {
    const url = route.request().url()
    if (url === host)
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="nl"><body>${markup}</body></html>`,
      })
    if (!url.startsWith(host) || !url.endsWith('.js')) return route.abort()
    const file = new URL(url.slice(host.length), dist)
    if (!file.href.startsWith(dist.href)) return route.abort()
    return route.fulfill({ path: fileURLToPath(file) })
  })
  await page.goto(host)
  const target = import.meta.resolve(entry)
  assert.ok(target.startsWith(dist.href), target)
  await page.evaluate(
    async (url) => {
      await import(url)
    },
    host + target.slice(dist.href.length),
  )
  const registered = await page.evaluate(
    (names) => names.filter((name) => customElements.get(name)),
    tags,
  )
  return { page, registered }
}

test('the full bundle registers every tag', async (t) => {
  const { registered } = await load(t, 'lintje')
  assert.deepEqual(registered, tags)
})

test('forms brings fields and buttons without the map, charts, table, chat or shell', async (t) => {
  const { registered } = await load(t, 'lintje/forms')
  for (const tag of ['lintje-form', 'lintje-text-input', 'lintje-button'])
    assert.ok(registered.includes(tag), tag)
  for (const tag of [
    'lintje-map',
    'lintje-chart',
    'lintje-data-table',
    'lintje-chat',
    'lintje-shell',
  ])
    assert.ok(!registered.includes(tag), tag)
})

test('the button entry renders a working button without loading forms or the map', async (t) => {
  const { page, registered } = await load(
    t,
    'lintje/tag/button',
    '<lintje-button>Bewaren</lintje-button>',
  )
  assert.ok(!registered.includes('lintje-form'))
  assert.ok(!registered.includes('lintje-map'))
  assert.ok(registered.includes('lintje-button'))
  await page.getByRole('button', { name: 'Bewaren' }).click({ timeout: 3000 })
})

const bin = fileURLToPath(new URL('../bin/lintje.mjs', import.meta.url))
const examples = fileURLToPath(new URL('../examples/', import.meta.url))
const apps = readdirSync(examples).filter((name) => existsSync(join(examples, name, 'index.html')))

// Check each application separately: two pages can use the same id for different tags.
test('the packaged checker accepts the example applications', () => {
  assert.ok(apps.length)
  for (const name of apps) {
    if (name === 'styleguide') continue
    const files = readdirSync(join(examples, name)).filter((file) => /\.(html|js|css)$/.test(file))
    const output = execFileSync(process.execPath, [bin, 'check', '--coverage', ...files], {
      cwd: join(examples, name),
      encoding: 'utf8',
    })
    console.log(name, output)
    assert.match(output, /unieke tags herkend/)
  }
})

test('the rendered example pages honour the data and event contracts', async (t) => {
  const server = spawn(process.execPath, [bin, 'examples', '--port', '0'])
  t.after(() => server.kill())
  const url = await new Promise((resolve, reject) => {
    server.stdout.once('data', (data) => resolve(String(data).split('\n')[0]))
    server.once('exit', (status) => reject(new Error('example server stopped: ' + status)))
  })
  const page = await browser.newPage()
  t.after(() => page.close())
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    window.sent = []
    const dispatch = EventTarget.prototype.dispatchEvent
    EventTarget.prototype.dispatchEvent = function (event) {
      if (this.localName?.startsWith('lintje-') && event.type.startsWith('lintje-'))
        window.sent.push([this.localName, event.type])
      return dispatch.call(this, event)
    }
  })
  for (const name of ['', ...apps]) {
    const address = new URL(name ? name + '/' : '', url)
    if (name === 'dashboard') address.search = '?filters=open'
    await page.goto(address.href)
    await page.waitForFunction(() => !!document.querySelector('lintje-shell')?.data, undefined, {
      timeout: 10000,
    })
    if (name === 'dashboard') {
      await page
        .locator('lintje-filter-bar')
        .getByRole('button', { name: 'Balie', exact: true })
        .click({ timeout: 5000 })
      await page.waitForURL(/kind=counter/, { timeout: 5000 })
    }
    const { rows, events } = await page.evaluate(async () => {
      await document.fonts.ready
      const data = []
      for (const node of document.querySelectorAll('*')) {
        if (node.localName.startsWith('lintje-') && node.data != null)
          data.push([node.localName, node.data])
      }
      return { rows: data, events: window.sent }
    })
    console.log(name || 'index', rows.length, 'data', events.length, 'events')
    if (name === 'dashboard')
      assert.ok(
        events.some(
          ([tag, event]) => tag === 'lintje-filter-bar' && event === 'lintje-values-change',
        ),
      )
    errors.push(...checkRendered(rows, events).map((message) => name + ' ' + message))
  }
  assert.deepEqual(errors, [])
})
