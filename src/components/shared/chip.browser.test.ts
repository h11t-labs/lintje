/**
 * The cross on a chip is one drawing: the shared chip's width in the tag input, the multiselect
 * and the attachment, and a cross makes none of them higher.
 */
import { afterEach, describe, expect, it } from 'vitest'
import '../content/attachment/attachment'
import '../inputs/multiselect/multiselect'
import '../inputs/tag-input/tag-input'

type Lit = HTMLElement & { updateComplete: Promise<unknown> }

async function mount(tag: string, props: object): Promise<Lit> {
  const element = Object.assign(document.createElement(tag) as Lit, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const box = (element: Lit, selector: string): DOMRect =>
  element.shadowRoot!.querySelector(selector)!.getBoundingClientRect()

const OPTIONS = [{ value: 'spoed', label: 'spoed' }]
const FILE = { id: 'a', name: 'verklaring.pdf', size: 1000, state: 'done' }

afterEach(() => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.styleVersion
})

describe.each(['classic', 'new'])('the cross on a chip in the %s house style', (style) => {
  it.each([
    ['lintje-tag-input', { label: 'Labels', value: ['spoed'] }, '.lintje-tag-input__remove'],
    [
      'lintje-multiselect',
      { label: 'Labels', options: OPTIONS, value: ['spoed'] },
      '.lintje-multiselect__chip-remove',
    ],
    ['lintje-attachment', { data: FILE, removable: true }, '.lintje-attachment__remove'],
  ])('is 28 px wide in %s', async (tag, props, cross) => {
    document.documentElement.dataset.styleVersion = style
    expect(box(await mount(tag, props), cross).width).toBe(28)
  })

  it('leaves the field and the file as high as without it', async () => {
    document.documentElement.dataset.styleVersion = style
    const chosen = { label: 'Labels', options: OPTIONS, value: ['spoed'] }
    const field = await mount('lintje-multiselect', chosen)
    const off = await mount('lintje-multiselect', { ...chosen, disabled: true })
    const chip = '.lintje-multiselect__chip'
    expect(box(field, chip).height).toBe(28)
    expect(box(field, chip).height).toBe(box(off, chip).height)
    expect(box(field, '.lintje-multiselect__field').height).toBe(48)

    // A file that failed has "Opnieuw" beside the cross.
    const data = { ...FILE, state: 'error', retry: true }
    const bare = await mount('lintje-attachment', { data: FILE })
    for (const props of [
      { data: FILE, removable: true },
      { data, removable: true },
    ]) {
      const file = await mount('lintje-attachment', props)
      expect(box(file, '.lintje-attachment').height).toBe(box(bare, '.lintje-attachment').height)
    }
  })
})
