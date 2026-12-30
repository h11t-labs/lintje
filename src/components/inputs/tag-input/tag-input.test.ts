/**
 * The keyword field: how text becomes chips (arithmetic), the keyboard that walks and
 * removes them, the suggestions, and the states every input shares.
 */
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './tag-input'
import { addWords, splitWords, type LintjeTagInput } from './tag-input'

async function mount(props: Partial<LintjeTagInput> = {}): Promise<LintjeTagInput> {
  const element = document.createElement('lintje-tag-input')
  element.label = 'Trefwoorden'
  Object.assign(element, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const field = (element: LintjeTagInput): HTMLInputElement =>
  element.renderRoot.querySelector('.lintje-tag-input__input')!

const chips = (element: LintjeTagInput): string[] =>
  [...element.renderRoot.querySelectorAll('.lintje-tag-input__chip')].map(
    (chip) => chip.textContent?.trim() ?? '',
  )

async function type(element: LintjeTagInput, text: string): Promise<void> {
  field(element).value = text
  field(element).dispatchEvent(new Event('input', { bubbles: true }))
  await element.updateComplete
}

async function press(target: Element, key: string): Promise<void> {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await Promise.resolve()
}

const status = (element: LintjeTagInput): string =>
  element.renderRoot.querySelector('[role="status"]')?.textContent ?? ''
const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

/** What the status region says, after its fill frame. */
async function said(element: LintjeTagInput): Promise<string> {
  await element.updateComplete
  await frame()
  await element.updateComplete
  return status(element)
}

function listen(element: LintjeTagInput, name = 'lintje-values-change'): unknown[] {
  const seen: unknown[] = []
  element.addEventListener(name, (event) => seen.push((event as CustomEvent).detail))
  return seen
}

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  vi.useRealTimers()
})

describe('the arithmetic', () => {
  it('splits on commas and new lines and drops the space around a word', () => {
    expect(splitWords(' toegang, vergaderzaal ,,\nafzet ')).toEqual([
      'toegang',
      'vergaderzaal',
      'afzet',
    ])
  })

  it('adds no word twice, whatever its case, and names the duplicate', () => {
    expect(addWords(['toegang'], ['Toegang', 'afzet'])).toEqual({
      next: ['toegang', 'afzet'],
      added: ['afzet'],
      duplicate: 'toegang',
    })
  })
})

describe('lintje-tag-input', () => {
  it('is a group with its chips in a list, each cross a named button', async () => {
    const element = await mount({ value: ['toegang', 'vergaderzaal'] })
    const group = element.renderRoot.querySelector('[role="group"]')!
    expect(group.getAttribute('aria-labelledby')).toBe('lintje-input-label')
    expect(group.querySelectorAll('ul > li')).toHaveLength(2)
    expect(element.renderRoot.querySelector('button')?.getAttribute('aria-label')).toBe(
      'toegang verwijderen',
    )
  })

  it('makes a chip on Enter and on a comma, and commits the list', async () => {
    const element = await mount({ name: 'p.trefwoorden', value: ['toegang'] })
    const seen = listen(element)
    await type(element, ' vergaderzaal ')
    await press(field(element), 'Enter')
    await element.updateComplete
    await type(element, 'afzet')
    await press(field(element), ',')
    await element.updateComplete
    expect(chips(element)).toEqual(['toegang', 'vergaderzaal', 'afzet'])
    expect(seen).toEqual([
      { 'p.trefwoorden': ['toegang', 'vergaderzaal'] },
      { 'p.trefwoorden': ['toegang', 'vergaderzaal', 'afzet'] },
    ])
    expect(field(element).value).toBe('')
    expect(await said(element)).toBe('afzet toegevoegd')
  })

  it('makes a chip of what was typed when the field is left, not when a chip takes the focus', async () => {
    const element = await mount({ name: 'p.trefwoorden', value: ['toegang'] })
    const seen = listen(element)
    await type(element, 'vergaderzaal')
    const chip = element.renderRoot.querySelector('.lintje-tag-input__chip')!
    field(element).dispatchEvent(new FocusEvent('blur', { relatedTarget: chip }))
    await element.updateComplete
    expect(chips(element)).toEqual(['toegang'])

    field(element).dispatchEvent(new FocusEvent('blur', { relatedTarget: null }))
    await element.updateComplete
    expect(chips(element)).toEqual(['toegang', 'vergaderzaal'])
    expect(seen).toEqual([{ 'p.trefwoorden': ['toegang', 'vergaderzaal'] }])
    expect(field(element).value).toBe('')
  })

  it('lights the existing chip for a second instead of adding a duplicate', async () => {
    vi.useFakeTimers()
    const element = await mount({ value: ['toegang'] })
    const seen = listen(element, 'lintje-change')
    await type(element, 'Toegang')
    await press(field(element), 'Enter')
    await element.updateComplete
    expect(seen).toEqual([])
    expect(element.renderRoot.querySelector('.is-flash')?.textContent?.trim()).toBe('toegang')
    vi.advanceTimersByTime(1000)
    await element.updateComplete
    expect(element.renderRoot.querySelector('.is-flash')).toBeNull()
  })

  it('says a word that is there already, also the second time', async () => {
    const element = await mount({ value: ['toegang'] })
    await type(element, 'Toegang')
    await press(field(element), 'Enter')
    expect(await said(element)).toBe('toegang staat er al')
    await type(element, 'toegang')
    await press(field(element), 'Enter')
    await element.updateComplete
    expect(status(element)).toBe('')
    expect(await said(element)).toBe('toegang staat er al')
  })

  it('shows in its foot that a word is there already, until the reader types again', async () => {
    const element = await mount({ value: ['toegang'] })
    const note = () =>
      element.renderRoot.querySelector('.lintje-tag-input__repeated')?.textContent?.trim() ?? null
    await type(element, 'Toegang')
    await press(field(element), 'Enter')
    await element.updateComplete
    // Seen in the foot; heard once, from the status region.
    expect(note()).toBe('toegang staat er al')
    expect(
      element.renderRoot.querySelector('.lintje-tag-input__repeated')?.getAttribute('aria-hidden'),
    ).toBe('true')
    await type(element, 'a')
    expect(note()).toBeNull()
  })

  it('says what it added and which word was there already, in one sentence', async () => {
    const element = await mount({ value: ['toegang'] })
    await type(element, 'afzet, Toegang')
    await press(field(element), 'Enter')
    expect(await said(element)).toBe('afzet toegevoegd. toegang staat er al')
  })

  it('walks the crosses, each a named button, and tells the field how the keys work', async () => {
    const element = await mount({ value: ['toegang'] })
    await press(field(element), 'ArrowLeft')
    const focused = element.shadowRoot!.activeElement!
    expect(focused.localName).toBe('button')
    expect(focused.getAttribute('aria-label')).toBe('toegang verwijderen')
    expect(
      element.renderRoot.querySelector('.lintje-tag-input__chip')?.hasAttribute('tabindex'),
    ).toBe(false)
    const keys = element.shadowRoot!.getElementById(
      field(element).getAttribute('aria-describedby')!.split(' ').at(-1)!,
    )
    expect(keys?.textContent).toContain('Backspace of Delete')
  })

  it('turns a paste with commas into chips', async () => {
    const element = await mount()
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: () => 'toegang, vergaderzaal, afzet' },
    })
    field(element).dispatchEvent(event)
    await element.updateComplete
    expect(event.defaultPrevented).toBe(true)
    expect(chips(element)).toEqual(['toegang', 'vergaderzaal', 'afzet'])
  })

  it('selects the last chip with Backspace, and removes it with a second one', async () => {
    const element = await mount({ value: ['toegang', 'vergaderzaal'], name: 'p.t' })
    const seen = listen(element)
    await press(field(element), 'Backspace')
    const last = element.renderRoot.querySelector<HTMLElement>('[data-index="1"]')!
    expect(element.shadowRoot!.activeElement).toBe(last)
    await press(last, 'Backspace')
    await element.updateComplete
    expect(chips(element)).toEqual(['toegang'])
    expect(seen).toEqual([{ 'p.t': ['toegang'] }])
  })

  it('walks the chips with the arrows and removes one with Delete', async () => {
    const element = await mount({ value: ['toegang', 'vergaderzaal', 'afzet'] })
    await press(field(element), 'ArrowLeft')
    await press(element.shadowRoot!.activeElement!, 'ArrowLeft')
    const middle = element.shadowRoot!.activeElement as HTMLElement
    expect(middle.dataset.index).toBe('1')
    await press(middle, 'Delete')
    await element.updateComplete
    await element.updateComplete
    expect(chips(element)).toEqual(['toegang', 'afzet'])
  })

  it('suggests the options that contain the text and keeps an option by its value', async () => {
    const element = await mount({
      options: [
        { value: 'toe', label: 'Toegang' },
        { value: 'vz', label: 'Vergaderzaal' },
      ],
    })
    await type(element, 'ver')
    const options = element.renderRoot.querySelectorAll('[role="option"]')
    expect([...options].map((option) => option.textContent?.trim())).toEqual(['Vergaderzaal'])
    expect(field(element).getAttribute('aria-expanded')).toBe('true')
    await press(field(element), 'Enter')
    await element.updateComplete
    expect(element.value).toEqual(['vz'])
    expect(chips(element)).toEqual(['Vergaderzaal'])
    // A word that is no option is still taken.
    await type(element, 'afzetting')
    await press(field(element), 'Enter')
    await element.updateComplete
    expect(element.value).toEqual(['vz', 'afzetting'])
  })

  it('adds the pointed suggestion on Tab, once, and the typed text without one', async () => {
    const element = await mount({
      options: [
        { value: 'toe', label: 'Toegang' },
        { value: 'vz', label: 'Vergaderzaal' },
      ],
    })
    await type(element, 'ver')
    await press(field(element), 'Tab')
    field(element).dispatchEvent(new FocusEvent('blur', { relatedTarget: null }))
    await element.updateComplete
    expect(element.value).toEqual(['vz'])
    expect(field(element).value).toBe('')

    await type(element, 'afzet')
    expect(field(element).getAttribute('aria-expanded')).toBe('false')
    await press(field(element), 'Tab')
    field(element).dispatchEvent(new FocusEvent('blur', { relatedTarget: null }))
    await element.updateComplete
    expect(element.value).toEqual(['vz', 'afzet'])
  })

  it('points at the first and the last suggestion with Home and End, only in an open list', async () => {
    const element = await mount({
      options: [
        { value: 'a', label: 'Aanvraag' },
        { value: 'b', label: 'Aanvraagformulier' },
        { value: 'c', label: 'Aanvraagnummer' },
      ],
    })
    await type(element, 'aanv')
    const active = () => element.renderRoot.querySelector('.is-active')?.textContent?.trim()
    const end = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })
    field(element).dispatchEvent(end)
    await element.updateComplete
    expect(end.defaultPrevented).toBe(true)
    expect(active()).toBe('Aanvraagnummer')
    await press(field(element), 'Home')
    await element.updateComplete
    expect(active()).toBe('Aanvraag')

    field(element).dispatchEvent(new FocusEvent('blur', { relatedTarget: null }))
    await element.updateComplete
    const home = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })
    field(element).dispatchEvent(home)
    expect(home.defaultPrevented).toBe(false)
  })

  it('draws a suggestion whole, with the typed text in bold', async () => {
    const element = await mount({ options: [{ value: 'vz', label: 'Vergaderzaal' }] })
    await type(element, 'zaal')
    const option = element.renderRoot.querySelector('[role="option"]')!
    expect(option.textContent?.trim()).toBe('Vergaderzaal')
    expect(option.querySelector('strong')?.textContent).toBe('zaal')
  })

  it('draws the error with its glyph and points at it', async () => {
    const element = await mount({ error: 'Hoogstens 10 trefwoorden' })
    const message = element.renderRoot.querySelector('.lintje-field__error')!
    expect(message.querySelector('svg')).not.toBeNull()
    expect(field(element).getAttribute('aria-describedby')?.split(' ')[0]).toBe(message.id)
    expect(field(element).getAttribute('aria-invalid')).toBe('true')
  })

  it('draws the chips without a cross and commits nothing when disabled', async () => {
    const element = await mount({ value: ['toegang'], disabled: true, name: 'p.t' })
    const seen = listen(element)
    expect(field(element).disabled).toBe(true)
    expect(element.renderRoot.querySelector('button')).toBeNull()
    ;(element as unknown as { commit(value: unknown): void }).commit('iets')
    expect(seen).toEqual([])
  })

  it('says nothing to the host without a name', async () => {
    const element = await mount()
    const seen = listen(element)
    const heard = listen(element, 'lintje-change')
    await type(element, 'toegang')
    await press(field(element), 'Enter')
    expect(seen).toEqual([])
    expect(heard).toEqual([{ value: ['toegang'] }])
  })
})

describe('the option the keys stand on', () => {
  it('draws the focus ring inside the row, beside the fill of a hover', () => {
    // Read from disk: vitest does not run the CSS pipeline, so an `?inline` import is empty.
    const css = readFileSync('src/components/inputs/tag-input/tag-input.css', 'utf8')
    expect(css).toMatch(
      /__option\.is-active \{\s*outline: var\(--focus-width\) solid var\(--lintje-focus, var\(--color-focus\)\);\s*outline-offset: var\(--focus-inset\);/,
    )
  })
})

describe('two options of one name', () => {
  it('adds the one that was chosen', async () => {
    const options = [
      { value: '1', label: 'J. de Vries' },
      { value: '2', label: 'J. de Vries' },
    ]
    for (const key of ['Enter', 'Tab']) {
      const element = await mount({ options })
      await type(element, 'vries')
      await press(field(element), 'ArrowDown')
      await press(field(element), key)
      expect(element.value).toEqual(['2'])
    }
    const element = await mount({ options, value: ['1'] })
    await type(element, 'vries')
    element.renderRoot.querySelector<HTMLElement>('[role="option"]')!.click()
    expect(element.value).toEqual(['1', '2'])
  })
})

describe('text that is not a chip yet', () => {
  it('pastes keywords over the selected text, not after it', async () => {
    const element = await mount()
    await type(element, 'oud')
    field(element).setSelectionRange(0, 3)
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    Object.assign(paste, { clipboardData: { getData: () => 'nieuw,ander' } })
    field(element).dispatchEvent(paste)
    expect(element.value).toEqual(['nieuw', 'ander'])
  })

  it('becomes a chip too when the reader leaves by a chip', async () => {
    const element = await mount({ value: ['een'] })
    field(element).focus()
    await type(element, 'twee')
    const chip = element.renderRoot.querySelector<HTMLElement>('[data-index="0"]')!
    chip.focus()
    await element.updateComplete
    expect(element.value).toEqual(['een'])
    chip.dispatchEvent(new FocusEvent('blur', { relatedTarget: null }))
    expect(element.value).toEqual(['een', 'twee'])
  })
})
