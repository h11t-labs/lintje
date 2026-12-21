/** A host loads the published entry and its chunks without Vite's source aliases. */
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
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
