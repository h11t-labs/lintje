import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compare, contract, surface } from './contract.mjs'

test('reports additions, removals and changed signatures, ignoring prose and paths', () => {
  const snapshot = (type, description) =>
    surface(
      new Map([
        [
          'lintje-demo',
          {
            name: 'Demo',
            description,
            members: [{ name: 'value', type: { text: type }, description }],
            attributes: [{ name: 'value', type: { text: type } }],
            events: [{ name: 'lintje-change', type: { text: 'CustomEvent<' + type + '>' } }],
            slots: [{ name: 'actions', description }],
            methods: [{ name: 'clear', return: { text: type } }],
          },
        ],
      ]),
      {
        Data: {
          kind: 'interface',
          module: description,
          fields: [{ name: 'value', type, optional: false }],
        },
        Choice: {
          kind: 'union',
          discriminant: 'kind',
          variants: [{ value: 'item', fields: [{ name: 'id', type }] }],
        },
        Id: { kind: 'alias', text: type },
      },
      new Map(),
    )
  const before = snapshot('string', 'old')
  assert.deepEqual(before, snapshot('string', 'new'))
  const after = snapshot('number', 'new')
  after.delete('slot lintje-demo.actions')
  after.set('tag lintje-extra', 'Extra')
  const result = compare(before, after)
  assert.match(result, /Verwijderd \(1\)\n  slot lintje-demo.actions/)
  assert.match(result, /Toegevoegd \(1\)\n  tag lintje-extra/)
  assert.match(result, /Gewijzigd \(7\)/)
  assert.match(result, /type Data.value verplicht string → verplicht number/)
  assert.match(result, /event lintje-demo.lintje-change/)
})

test('compares public token definitions including dark overrides, skipping private tokens', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'lintje-surface-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'tokens'))
  function snapshot(value) {
    writeFileSync(
      join(dir, 'tokens/tokens.css'),
      `
      :root { --private: ${value}; }
      /* Layers 2 and 3 */
      :root { --surface: var(--private); }
      @media screen { [data-mode='dark'] { --surface: ${value}; } }`,
    )
    return contract(dir)
  }
  const result = compare(snapshot('a'), snapshot('b'))
  assert.match(result, /Gewijzigd \(1\)\n  token --surface .*dark.* a → .*dark.* b/)
})

test('follows exported data types and skips unrelated helpers', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'lintje-exports-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const name of ['tokens', 'bundle']) mkdirSync(join(dir, name))
  writeFileSync(join(dir, 'tokens/tokens.css'), '/* Layers 2 and 3 */ :root { --ink: blue; }')
  writeFileSync(join(dir, 'bundle/index.ts'), "export type { Public } from '../types'")
  writeFileSync(
    join(dir, 'types.ts'),
    'export interface Public { item: Item }\nexport type Item = string\nexport type Helper = boolean',
  )
  const rows = contract(dir)
  assert.ok(rows.has('type Public.item'))
  assert.ok(rows.has('type Item'))
  assert.ok(!rows.has('type Helper'))
})
