/** A busy form disables its fields natively; the field that had the focus gets it back after. */
import { describe, expect, it } from 'vitest'
import { deepActiveElement } from '../../../core/focus'
import './form'
import '../../inputs/text-input/text-input'
import type { LintjeForm } from './form'
import { frames } from '../../../core/test-frames'

describe('lintje-form while busy', () => {
  it('gives the focus back to the field that submitted, once the save is done', async () => {
    const form = document.createElement('lintje-form') as LintjeForm
    form.innerHTML = '<lintje-text-input name="titel" label="Titel"></lintje-text-input>'
    document.body.append(form)
    await form.updateComplete
    const host = form.querySelector('lintje-text-input')!
    await (host as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete
    const input = host.shadowRoot!.querySelector('input')!
    input.focus()
    expect(deepActiveElement()).toBe(input)

    form.busy = true
    await frames()
    expect(input.disabled).toBe(true)
    form.busy = false
    await frames()
    await frames()
    expect(input.disabled).toBe(false)
    expect(deepActiveElement()).toBe(input)
    form.remove()
  })
})

it('discards a draft beside a native file field that already holds a file', async () => {
  document.body.innerHTML = `<lintje-form><input type="file" name="bijlage" />
    <lintje-text-input name="titel" label="Titel"></lintje-text-input></lintje-form>`
  const file = document.querySelector<HTMLInputElement>('input')!
  const files = new DataTransfer()
  files.items.add(new File(['x'], 'brief.txt'))
  file.files = files.files
  const form = document.querySelector('lintje-form')!
  await form.updateComplete
  const title = document.querySelector('lintje-text-input')!
  title.value = 'Anders'
  title.dispatchEvent(
    new CustomEvent('lintje-change', {
      detail: { value: 'Anders' },
      bubbles: true,
      composed: true,
    }),
  )
  await form.updateComplete
  form.discardDraft()
  await form.updateComplete
  expect(title.value).toBe('')
  expect(file.files).toHaveLength(1)
  // Another file, chosen since, does not go along unseen.
  const other = new DataTransfer()
  other.items.add(new File(['y'], 'foto.png'))
  file.files = other.files
  form.discardDraft()
  expect(file.files).toHaveLength(0)
})
