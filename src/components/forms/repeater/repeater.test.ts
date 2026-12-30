/**
 * The repeater: it asks and the host answers. It numbers and names the rows, holds `min` and
 * `max`, and lets the focus and the live region follow the host's answer.
 */
import { describe, expect, it } from 'vitest'
import './repeater'
import '../form-section/form-section'
import { firstFocusable, type LintjeRepeater, type LintjeRepeaterRow } from './repeater'

function row(name: string): LintjeRepeaterRow {
  const element = document.createElement('lintje-repeater-row')
  element.innerHTML = `<input aria-label="Naam" value="${name}"><select aria-label="Rol"></select>`
  return element
}

async function mount(
  names: string[],
  props: Partial<LintjeRepeater> = {},
): Promise<LintjeRepeater> {
  const element = Object.assign(document.createElement('lintje-repeater'), {
    heading: 'Betrokkenen',
    itemLabel: 'Betrokkene',
    ...props,
  })
  element.append(...names.map(row))
  document.body.append(element)
  await settle(element)
  return element
}

/** The slot reports its rows after the first render; then the rows draw. */
async function settle(element: LintjeRepeater): Promise<void> {
  await element.updateComplete
  await new Promise((resolve) => setTimeout(resolve, 0))
  await element.updateComplete
  for (const child of element.children) await (child as LintjeRepeaterRow).updateComplete
}

const rows = (element: LintjeRepeater): LintjeRepeaterRow[] =>
  [...element.children] as LintjeRepeaterRow[]
const removeButton = (item: LintjeRepeaterRow) =>
  item.shadowRoot!.querySelector('lintje-icon-button')!
const addButton = (element: LintjeRepeater) => element.shadowRoot!.querySelector('lintje-button')!

describe('lintje-repeater', () => {
  it('still takes its heading from the old `legend`, and `heading` wins', async () => {
    const element = await mount([], { heading: '' })
    element.setAttribute('legend', 'Contactpersonen')
    await element.updateComplete
    const legend = element.shadowRoot!.querySelector('fieldset legend')!
    expect(legend.textContent).toBe('Contactpersonen')
    element.heading = 'Betrokkenen'
    await element.updateComplete
    expect(legend.textContent).toBe('Betrokkenen')
  })

  it('is a fieldset with its legend, the add button and the count', async () => {
    const element = await mount(['J. de Vries', 'A. Jansen'], { max: 10 })
    const root = element.shadowRoot!
    expect(root.querySelector('fieldset legend')!.textContent).toBe('Betrokkenen')
    expect(addButton(element).textContent!.trim()).toBe('Betrokkene toevoegen')
    expect(addButton(element).getAttribute('icon')).toBe('functioneel-plus')
    expect(root.querySelector('.lintje-repeater__count')!.textContent).toBe('2 van hoogstens 10')
  })

  it('numbers its rows and names their remove buttons', async () => {
    const element = await mount(['J. de Vries', 'A. Jansen'])
    expect(rows(element).map((item) => item.index)).toEqual([0, 1])
    expect(removeButton(rows(element)[1]).getAttribute('label')).toBe('Betrokkene 2 verwijderen')
    expect(removeButton(rows(element)[1]).getAttribute('icon')).toBe('functioneel-verwijderen')
    // Each row is a group named after it, so its fields are heard as that row's.
    await rows(element)[1]!.updateComplete
    const group = rows(element)[1]!.shadowRoot!.querySelector('.lintje-repeater-row')!
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-label')).toBe('Betrokkene 2')
  })

  it('disables the remove buttons at min rows and the add button at max', async () => {
    const atMin = await mount(['J. de Vries'], { min: 1 })
    expect(removeButton(rows(atMin)[0]).hasAttribute('disabled')).toBe(true)

    const atMax = await mount(['J. de Vries', 'A. Jansen'], { max: 2 })
    expect(addButton(atMax).hasAttribute('disabled')).toBe(true)
    let asked = 0
    atMax.addEventListener('lintje-row-add', () => asked++)
    addButton(atMax).click()
    expect(asked).toBe(0)
  })

  it('asks to add a row with the index it will get, and announces it when the host adds it', async () => {
    const element = await mount(['J. de Vries'])
    const asked: unknown[] = []
    element.addEventListener('lintje-row-add', (event) => {
      asked.push((event as CustomEvent).detail)
      element.append(row(''))
    })
    addButton(element).click()
    await settle(element)
    expect(asked).toEqual([{ count: 1 }])
    expect(element.shadowRoot!.querySelector('[aria-live]')!.textContent).toBe(
      'Betrokkene 2 toegevoegd',
    )
  })

  it('asks to remove a row with its index, composed, and announces it when the host does', async () => {
    const element = await mount(['J. de Vries', 'A. Jansen', 'K. Bakker'])
    const asked: unknown[] = []
    document.addEventListener(
      'lintje-row-remove',
      (event) => {
        asked.push((event as CustomEvent).detail)
        rows(element)[(event as CustomEvent<{ index: number }>).detail.index].remove()
      },
      { once: true },
    )
    removeButton(rows(element)[1]).click()
    await settle(element)
    expect(asked).toEqual([{ index: 1 }])
    expect(rows(element).map((item) => item.index)).toEqual([0, 1])
    expect(element.shadowRoot!.querySelector('[aria-live]')!.textContent).toBe(
      'Betrokkene 2 verwijderd',
    )
    // The focus goes to the remove button of the row above the one that went.
    let active: Element | null = document.activeElement
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement
    const above = removeButton(rows(element)[0]) as unknown as HTMLElement
    expect(above.shadowRoot?.contains(active) || above === active).toBe(true)
  })

  it('says a removed row again when row 2 goes twice in a row, emptying the region first', async () => {
    const element = await mount(['J. de Vries', 'A. Jansen', 'K. Bakker'])
    const region = element.shadowRoot!.querySelector('[aria-live]')!
    const slot = element.shadowRoot!.querySelector('slot')!
    const frame = (): Promise<void> =>
      new Promise((resolve) => requestAnimationFrame(() => resolve()))
    const removeSecond = async (): Promise<void> => {
      const synced = new Promise((resolve) =>
        slot.addEventListener('slotchange', resolve, { once: true }),
      )
      document.addEventListener(
        'lintje-row-remove',
        (event) => rows(element)[(event as CustomEvent<{ index: number }>).detail.index].remove(),
        { once: true },
      )
      removeButton(rows(element)[1]).click()
      await synced
      await element.updateComplete
    }

    await removeSecond()
    await frame()
    await element.updateComplete
    expect(region.textContent).toBe('Betrokkene 2 verwijderd')

    await removeSecond()
    expect(region.textContent).toBe('')
    await frame()
    await element.updateComplete
    expect(region.textContent).toBe('Betrokkene 2 verwijderd')
    expect(rows(element)).toHaveLength(1)
  })
})

describe('firstFocusable()', () => {
  it('finds the first field of a row before its remove button, through shadow roots', async () => {
    const element = await mount(['J. de Vries'])
    expect(firstFocusable(rows(element)[0])).toBe(rows(element)[0].querySelector('input'))

    const empty = document.createElement('lintje-repeater-row')
    document.body.append(empty)
    await empty.updateComplete
    await (removeButton(empty) as unknown as { updateComplete: Promise<unknown> }).updateComplete
    expect(firstFocusable(empty)!.tagName).toBe('BUTTON')
  })
})

describe('a disabled repeater', () => {
  const fields = (element: LintjeRepeater): (HTMLInputElement | HTMLSelectElement)[] => [
    ...element.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select'),
  ]

  it('turns off the fields in its rows, as a form section does, and hands them back', async () => {
    const element = await mount(['J. de Vries', 'A. Jansen'])
    // One field was off on its own: it stays off.
    const own = fields(element)[3]!
    own.disabled = true
    element.disabled = true
    await settle(element)
    expect(fields(element).map((field) => field.disabled)).toEqual([true, true, true, true])
    expect(rows(element).map((item) => item.disabled)).toEqual([true, true])

    element.disabled = false
    await settle(element)
    expect(fields(element).map((field) => field.disabled)).toEqual([false, false, false, true])
    expect(rows(element).map((item) => item.disabled)).toEqual([false, false])
  })

  it('gives its fields back on inside a form section that turns off and on again', async () => {
    const section = document.createElement('lintje-form-section')
    document.body.append(section)
    const element = await mount(['J. de Vries'])
    section.append(element)
    await settle(element)
    section.disabled = true
    await section.updateComplete
    await settle(element)
    expect(fields(element).every((field) => field.disabled)).toBe(true)
    section.disabled = false
    await section.updateComplete
    await settle(element)
    expect(element.disabled).toBe(false)
    expect(fields(element).some((field) => field.disabled)).toBe(false)
  })

  it('turns off a row the host adds while it is off', async () => {
    const element = await mount(['J. de Vries'], { disabled: true })
    element.append(row('A. Jansen'))
    await settle(element)
    expect(fields(element).every((field) => field.disabled)).toBe(true)
    element.disabled = false
    await settle(element)
    expect(fields(element).some((field) => field.disabled)).toBe(false)
  })
})

describe('a disabled repeater that is moved', () => {
  it('keeps the fields in its rows off, and gives them back', async () => {
    const element = await mount(['Anna', 'Bram'], { disabled: true })
    const elsewhere = document.createElement('div')
    document.body.append(elsewhere)
    elsewhere.append(element)
    await settle(element)
    const off = () => [...element.querySelectorAll('input')].map((input) => input.disabled)
    expect(off()).toEqual([true, true])
    element.disabled = false
    await settle(element)
    expect(off()).toEqual([false, false])
  })
})
