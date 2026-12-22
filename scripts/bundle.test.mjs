/** A host loads the published entry and its chunks without Vite's source aliases. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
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

// Check each application separately: two pages can use the same id for different tags.
test('the packaged checker accepts the example applications', () => {
  const bin = fileURLToPath(new URL('../bin/lintje.mjs', import.meta.url))
  const examples = fileURLToPath(new URL('../examples/', import.meta.url))
  const apps = readdirSync(examples).filter(
    (name) => name !== 'styleguide' && existsSync(join(examples, name, 'index.html')),
  )
  assert.ok(apps.length)
  for (const name of apps) {
    const files = readdirSync(join(examples, name)).filter((file) => /\.(html|js|css)$/.test(file))
    const output = execFileSync(process.execPath, [bin, 'check', '--coverage', ...files], {
      cwd: join(examples, name),
      encoding: 'utf8',
    })
    console.log(name, output)
    assert.match(output, /unieke tags herkend/)
    if (name === 'afspraak')
      assert.match(output, /[1-9]\d* gecontroleerd · 0 deels gecontroleerd · 0 overgeslagen/)
  }
})

test('the checker reaches every data assignment in the style guide scripts', () => {
  const bin = fileURLToPath(new URL('../bin/lintje.mjs', import.meta.url))
  const cwd = fileURLToPath(new URL('../examples/styleguide/', import.meta.url))
  const files = ['.', 'specimens'].flatMap((dir) =>
    readdirSync(join(cwd, dir))
      .filter((name) => name.endsWith('.js'))
      .map((name) => join(dir, name)),
  )
  const result = execFileSync(
    process.execPath,
    [bin, 'check', '--coverage', '--context=index.html', '--context=../_data/chat.js', ...files],
    { cwd, encoding: 'utf8' },
  )
  assert.match(result, /[1-9]\d* datatoewijzingen gevonden .* · 0 overgeslagen\s*$/)
})
