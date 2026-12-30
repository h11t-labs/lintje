/** The counter on a mark in a browser: its drawing is concentric with its target, in both house styles. */
import { afterEach, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import type { GraphData } from '../../../types'
import './graph'

type GraphElement = HTMLElement & { data: GraphData; updateComplete: Promise<unknown> }

afterEach(() => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.styleVersion
})

async function smallCounter(style: 'classic' | 'new'): Promise<HTMLElement> {
  if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
  const element = document.createElement('lintje-graph') as GraphElement
  element.data = {
    description: 'Drie personen.',
    types: [{ key: 'p', label: 'Persoon', icon: 'functioneel-persoon' }],
    nodes: [
      { id: 'a', label: 'Een', type: 'p', more: 3 },
      { id: 'b', label: 'Twee', type: 'p', more: 42 },
      { id: 'c', label: 'Drie', type: 'p', more: 128 },
    ],
    edges: [
      { from: 'a', to: 'b' },
      { from: 'a', to: 'c' },
    ],
  }
  document.body.append(element)
  await element.updateComplete
  const root = element.shadowRoot!
  const zoomOut = (): HTMLElement | null =>
    root.querySelector<HTMLElement>('.lintje-graph__zoom-button[aria-label="Uitzoomen"]')
  await expect.poll(() => zoomOut()).not.toBeNull()
  // Zoomed out, a card becomes a mark and its counter the small one.
  for (let step = 0; step < 12 && !root.querySelector('.lintje-graph__counter--small'); step++) {
    zoomOut()!.click()
    await new Promise((resolve) => setTimeout(resolve, 120))
  }
  const counter = root.querySelector<HTMLElement>('.lintje-graph__counter--small')
  expect(counter).not.toBeNull()
  return counter!
}

it('draws the small counter with the corner less its inset in the new style', async () => {
  const counter = await smallCounter('new')
  const outer = parseFloat(getComputedStyle(counter).borderTopLeftRadius)
  const drawing = getComputedStyle(counter, '::before')
  expect(outer).toBe(4)
  expect(parseFloat(drawing.borderTopLeftRadius)).toBe(outer - parseFloat(drawing.top))
})

it('keeps the small counter square in the classic style', async () => {
  const counter = await smallCounter('classic')
  expect(getComputedStyle(counter).borderTopLeftRadius).toBe('0px')
  expect(getComputedStyle(counter, '::before').borderTopLeftRadius).toBe('0px')
})

it('keeps the chosen node when a press on a counter folds another branch', async () => {
  const element = document.createElement('lintje-graph') as GraphElement
  element.data = {
    description: 'Vier personen.',
    types: [{ key: 'p', label: 'Persoon', icon: 'functioneel-persoon' }],
    nodes: ['a', 'b', 'c', 'd'].map((id) => ({ id, label: `Persoon ${id}`, type: 'p' })),
    edges: [
      { from: 'a', to: 'b' },
      { from: 'b', to: 'c' },
      { from: 'a', to: 'd' },
    ],
  }
  element.style.display = 'block'
  document.body.append(element)
  const find = (selector: string): HTMLElement | null =>
    element.shadowRoot!.querySelector<HTMLElement>(selector)
  await expect.poll(() => find('[data-node=d]')).not.toBeNull()
  // Until what appears has faded in and stands still.
  await new Promise((resolve) => setTimeout(resolve, 800))
  await userEvent.click(find('[data-node=d]')!)
  await expect.poll(() => find('[data-node=d]')!.getAttribute('aria-pressed')).toBe('true')
  const events: string[] = []
  for (const name of ['lintje-node-select', 'lintje-node-toggle'])
    element.addEventListener(name, () => events.push(name))
  await userEvent.hover(find('[data-node=b]')!)
  // On the sign, which the press redraws before the drawing hears it.
  const counter = find('[data-node=b] + .lintje-graph__counter')!
  const box = counter.getBoundingClientRect()
  const sign = counter.querySelector('svg')!.getBoundingClientRect()
  await userEvent.click(counter, {
    position: {
      x: sign.left - box.left + sign.width / 2,
      y: sign.top - box.top + sign.height / 2,
    },
  })
  await expect.poll(() => events).toContain('lintje-node-toggle')
  expect(events).toEqual(['lintje-node-toggle'])
  expect(find('[data-node=d]')!.getAttribute('aria-pressed')).toBe('true')
})

it('lays out a large diagram that was moved while the layout ran', async () => {
  const element = document.createElement('lintje-graph') as GraphElement
  const ids = Array.from({ length: 150 }, (_, index) => `n${index}`)
  element.data = {
    description: 'Honderdvijftig personen.',
    types: [{ key: 'p', label: 'Persoon', icon: 'functioneel-persoon' }],
    nodes: ids.map((id) => ({ id, label: id, type: 'p' })),
    edges: ids.slice(1).map((id, index) => ({ from: ids[Math.floor(index / 3)]!, to: id })),
  }
  element.style.display = 'block'
  document.body.append(element)
  await element.updateComplete
  expect(element.shadowRoot!.querySelector('lintje-spinner')).not.toBeNull()
  const elsewhere = document.createElement('div')
  document.body.append(elsewhere)
  elsewhere.append(element)
  await expect
    .poll(() => element.shadowRoot!.querySelector('lintje-spinner'), { timeout: 10_000 })
    .toBeNull()
  expect(
    element.shadowRoot!.querySelectorAll('[data-node-id], .lintje-graph__node').length,
  ).toBeGreaterThan(0)
})
