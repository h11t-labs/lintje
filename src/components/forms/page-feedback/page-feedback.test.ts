import { afterEach, describe, expect, it, vi } from 'vitest'
import './page-feedback'
import type { LintjePageFeedback } from './page-feedback'

async function mount(props: Partial<LintjePageFeedback> = {}): Promise<LintjePageFeedback> {
  const element = Object.assign(document.createElement('lintje-page-feedback'), props)
  document.body.append(element)
  await element.updateComplete
  return element
}
const find = (element: LintjePageFeedback, selector: string): HTMLElement | null =>
  element.shadowRoot!.querySelector(selector)
const press = async (element: LintjePageFeedback, word: string): Promise<void> => {
  const button = [...element.shadowRoot!.querySelectorAll('lintje-button')].find(
    (candidate) => candidate.textContent!.trim() === word,
  )!
  button.click()
  await element.updateComplete
}

afterEach(() => document.body.replaceChildren())

describe('lintje-page-feedback', () => {
  it('asks its question with Ja and Nee', async () => {
    const element = await mount({ question: 'Had u hier iets aan?' })
    expect(find(element, '.lintje-page-feedback__question')!.textContent).toBe(
      'Had u hier iets aan?',
    )
    const words = [...element.shadowRoot!.querySelectorAll('lintje-button')].map((button) =>
      button.textContent!.trim(),
    )
    expect(words).toEqual(['Ja', 'Nee'])
  })

  it('sends Ja at once and thanks the reader, with the focus on the thanks', async () => {
    const element = await mount()
    const heard = vi.fn()
    element.addEventListener('lintje-feedback', (event) => heard((event as CustomEvent).detail))
    await press(element, 'Ja')
    expect(heard).toHaveBeenCalledWith({ helpful: true })
    expect(element.state).toBe('done')
    const thanks = find(element, '.lintje-page-feedback__thanks')!
    expect(thanks.textContent).toContain('Bedankt voor uw reactie.')
    expect(element.shadowRoot!.activeElement).toBe(thanks)
  })

  it('opens the field after Nee, sends what the reader wrote, then thanks', async () => {
    const element = await mount()
    const answers = vi.fn()
    const comments = vi.fn()
    element.addEventListener('lintje-feedback', (event) => answers((event as CustomEvent).detail))
    element.addEventListener('lintje-feedback-comment', (event) =>
      comments((event as CustomEvent).detail),
    )
    await press(element, 'Nee')
    expect(answers).toHaveBeenCalledWith({ helpful: false })
    const field = find(element, 'lintje-textarea')!
    expect(field.getAttribute('label')).toBe('Wat miste u?')
    await (field as unknown as { updateComplete: Promise<unknown> }).updateComplete
    expect(element.shadowRoot!.activeElement).toBe(field)
    field.dispatchEvent(
      new CustomEvent('lintje-change', { detail: { value: '  Een voorbeeld  ' } }),
    )
    await press(element, 'Verstuur')
    expect(comments).toHaveBeenCalledWith({ comment: 'Een voorbeeld' })
    expect(find(element, '.lintje-page-feedback__thanks')).not.toBeNull()
  })

  it('forgets what was typed when the host starts over for another page', async () => {
    const element = await mount({ state: 'comment' })
    const field = (): HTMLElement & { value: string } =>
      find(element, 'lintje-textarea') as HTMLElement & { value: string }
    field().dispatchEvent(new CustomEvent('lintje-change', { detail: { value: 'Half af' } }))
    element.state = 'ask'
    await element.updateComplete
    await press(element, 'Nee')
    expect(field().value).toBe('')
  })

  it('sends no comment when the field stays empty, and starts over when the host says so', async () => {
    const element = await mount()
    const comments = vi.fn()
    element.addEventListener('lintje-feedback-comment', comments)
    await press(element, 'Nee')
    await press(element, 'Verstuur')
    expect(comments).not.toHaveBeenCalled()
    element.state = 'ask'
    await element.updateComplete
    expect(find(element, '.lintje-page-feedback__question')).not.toBeNull()
    expect(element.shadowRoot!.activeElement).toBeNull()
  })
})
