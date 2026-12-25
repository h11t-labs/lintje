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

// The path a host has in its CI since before `npx lintje check`.
test('the script of the skill starts the packaged checker', () => {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const output = execFileSync(
    process.execPath,
    ['skills/lintje/check.mjs', 'dist-elements/tokens.json', 'examples/index.html'],
    { cwd: root, encoding: 'utf8' },
  )
  assert.match(output, /Geen vondsten/)
  assert.ok(!existsSync(join(root, 'dist-elements/skills/lintje/bindings.mjs')))
})

// Check each application separately: two pages can use the same id for different tags.
test('the packaged checker accepts the example applications', () => {
  assert.ok(apps.length)
  for (const name of ['', '_data', '_shared', ...apps]) {
    const files = readdirSync(join(examples, name), { recursive: !!name }).filter((file) =>
      /\.(html|js|css)$/.test(file),
    )
    const output = execFileSync(process.execPath, [bin, 'check', '--coverage', ...files], {
      cwd: join(examples, name),
      encoding: 'utf8',
    })
    console.log(name, output)
    assert.match(output, /unieke tags herkend/)
    assert.doesNotMatch(output, /  hint  /)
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
  page.setDefaultTimeout(15000)
  async function inspect(name, expectedEvent) {
    const { rows, events } = await page.evaluate(async () => {
      await document.fonts.ready
      const data = []
      for (const node of document.querySelectorAll('*')) {
        if (node.localName.startsWith('lintje-') && node.data != null)
          data.push([node.localName, node.data])
      }
      return { rows: data, events: window.sent.splice(0) }
    })
    console.log(expectedEvent ?? name, rows.length, 'data', events.length, 'events')
    if (expectedEvent)
      assert.ok(
        events.some(([tag, event]) => tag === name && event === expectedEvent),
        name + ' ' + expectedEvent,
      )
    errors.push(...checkRendered(rows, events).map((message) => name + ' ' + message))
  }

  for (const name of ['', ...apps]) {
    const address = new URL(name ? name + '/' : '', url)
    if (name === 'dashboard') address.search = '?filters=open'
    await page.goto(address.href)
    await page.waitForFunction(() => !!document.querySelector('lintje-shell')?.data)
    await inspect(name || 'index')

    if (name === 'dashboard') {
      await page
        .locator('lintje-filter-bar')
        .getByRole('button', { name: 'Balie', exact: true })
        .click()
      await page.waitForURL(/kind=counter/)
      await inspect('lintje-filter-bar', 'lintje-values-change')
    }
    if (name === 'meldingen') {
      const table = page.locator('#table')
      await table.getByRole('button', { name: 'Titel', exact: true }).click()
      await table.locator('th[aria-sort="ascending"]').filter({ hasText: 'Titel' }).waitFor()
      assert.deepEqual(await table.evaluate((node) => node.data.sort), {
        key: 'title',
        direction: 'asc',
      })
      await inspect('lintje-data-table', 'lintje-sort-change')
    }
    if (name === 'chat') {
      const question = 'Hoeveel aanvragen waren er vorige week?'
      const input = page.getByRole('textbox', { name: 'Je vraag', exact: true })
      await input.fill(question)
      await input.press('Enter')
      await page.locator('lintje-chat-message').last().waitFor()
      assert.equal(
        await page.locator('#chat').evaluate((node) => node.data.turns.at(-1).message.text),
        question,
      )
      await page.waitForFunction(
        () => document.querySelector('#chat').data.turns.at(-1)?.answer?.state === 'ready',
      )
      await inspect('lintje-chat-composer', 'lintje-message-send')
    }
  }

  await page.goto(new URL('styleguide/?element=data-table', url).href)
  const west = page.getByRole('checkbox', { name: 'West selecteren', exact: true })
  await west.press('Space')
  await page.waitForFunction(() =>
    [...document.querySelectorAll('lintje-data-table')].some((table) =>
      table.data?.checkedIds?.includes('west'),
    ),
  )
  assert.ok(await west.isChecked())
  await inspect('lintje-data-table', 'lintje-checked-change')

  await page.goto(new URL('styleguide/?element=graph', url).href)
  const ada = page.locator('lintje-graph [data-node="ada"]')
  await ada.click()
  await page.locator('lintje-graph [data-node="ada"][aria-pressed="true"]').waitFor()
  await inspect('lintje-graph', 'lintje-node-select')
  assert.deepEqual(errors, [])
})
