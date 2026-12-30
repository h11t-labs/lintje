/** In a plain `<form>` a field posts what the reader just chose, without the host writing it back. */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../multiselect/multiselect'
import '../date-range/date-range'
import '../range/range'
import '../number-input/number-input'
import '../select/select'

type Field = HTMLElement & { updateComplete: Promise<unknown> }

async function inForm<T extends Field>(
  tag: string,
  props: object,
): Promise<{ form: HTMLFormElement; field: T }> {
  const form = document.createElement('form')
  const field = Object.assign(document.createElement(tag), {
    label: 'Veld',
    name: 'veld',
    ...props,
  })
  form.append(field)
  document.body.append(form)
  await (field as unknown as T).updateComplete
  return { form, field: field as unknown as T }
}
const posted = (form: HTMLFormElement) => [...new FormData(form).entries()]
const part = <E extends HTMLElement>(field: Field, selector: string): E =>
  field.shadowRoot!.querySelector<E>(selector)!

afterEach(() => document.body.replaceChildren())

describe('a plain form', () => {
  it('posts the options just ticked', async () => {
    const { form, field } = await inForm('lintje-multiselect', {
      options: [
        { value: 'a', label: 'Aanvraag' },
        { value: 'b', label: 'Bezwaar' },
      ],
      value: ['a'],
    })
    part(field, '[aria-haspopup]').click()
    await field.updateComplete
    const rows = [...field.shadowRoot!.querySelectorAll<HTMLElement>('lintje-checkbox')]
    const row = rows.find((one) => (one as unknown as { label: string }).label === 'Bezwaar')!
    await userEvent.click(row)
    await field.updateComplete
    expect(posted(form)).toEqual([
      ['veld', 'a'],
      ['veld', 'b'],
    ])
    form.reset()
    await field.updateComplete
    expect(posted(form)).toEqual([['veld', 'a']])
  })

  it('posts the days just applied, as ISO', async () => {
    const { form, field } = await inForm('lintje-date-range', {
      today: '2026-10-07',
      value: { from: '2026-10-01', to: '2026-10-02' },
    })
    part(field, '.lintje-date-range__field').click()
    await field.updateComplete
    const day = (n: number) =>
      [...field.shadowRoot!.querySelectorAll<HTMLElement>('[role="gridcell"]')].find(
        (cell) => cell.textContent!.trim() === String(n) && !cell.matches('.is-outside'),
      )!
    day(5).click()
    await field.updateComplete
    day(6).click()
    await field.updateComplete
    ;[...field.shadowRoot!.querySelectorAll<HTMLElement>('lintje-button')]
      .find((button) => button.textContent!.trim() === 'Toepassen')!
      .click()
    await field.updateComplete
    expect(posted(form)).toEqual([
      ['veld-from', '2026-10-05'],
      ['veld-to', '2026-10-06'],
    ])
  })

  it('posts the step of one handle and the steps of two', async () => {
    const one = await inForm('lintje-range', { single: true, steps: [5, 10, 15], value: 5 })
    part(one.field, 'input').focus()
    await userEvent.keyboard('{ArrowRight}')
    await one.field.updateComplete
    expect(posted(one.form)).toEqual([['veld', '10']])

    const two = await inForm('lintje-range', { steps: [5, 10, 15, 20], from: 0, to: 3 })
    part(two.field, 'input').focus()
    await userEvent.keyboard('{ArrowRight}')
    await two.field.updateComplete
    expect(posted(two.form)).toEqual([
      ['veld', '1'],
      ['veld', '3'],
    ])
    two.form.reset()
    await two.field.updateComplete
    expect(posted(two.form)).toEqual([
      ['veld', '0'],
      ['veld', '3'],
    ])
  })
})

describe('a form submitted from the change itself', () => {
  it.each([
    ['lintje-range', { single: true, steps: [5, 10, 15], value: 5 }, '10'],
    ['lintje-number-input', { value: 5, step: 5, required: true }, '10'],
  ])('posts the new value: %s', async (tag, props, value) => {
    const { form, field } = await inForm(tag, props)
    const seen: unknown[] = []
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      seen.push(posted(form))
    })
    field.addEventListener('lintje-change', () => form.requestSubmit())
    part(field, 'input').focus()
    await userEvent.keyboard(tag === 'lintje-range' ? '{ArrowRight}' : '{ArrowUp}{Tab}')
    expect(seen).toEqual([[['veld', value]]])
  })

  it('is not held back by a number refused before the press on plus', async () => {
    const { form, field } = await inForm('lintje-number-input', { value: 5, step: 5, min: 0 })
    const seen: unknown[] = []
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      seen.push(posted(form))
    })
    field.addEventListener('lintje-change', () => form.requestSubmit())
    await userEvent.fill(part(field, 'input'), '-1')
    await userEvent.click(part(field, '.lintje-number-input__step--up'))
    expect(seen).toEqual([[['veld', '10']]])
  })
})

describe('a select in the browser', () => {
  it('shows a value that comes with new options', async () => {
    const { field } = await inForm('lintje-select', {
      options: [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ],
      value: 'b',
    })
    Object.assign(field, {
      options: [
        { value: 'c', label: 'C' },
        { value: 'd', label: 'D' },
      ],
      value: 'd',
    })
    await field.updateComplete
    expect(part<HTMLSelectElement>(field, 'select').selectedIndex).toBe(1)
  })
})
