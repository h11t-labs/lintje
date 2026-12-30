/** The progress bar: a value, no value, and what it says to a screen reader. */
import { describe, expect, it } from 'vitest'
import './progress-bar'

async function mount(props: Record<string, unknown>): Promise<ShadowRoot> {
  const element = Object.assign(document.createElement('lintje-progress-bar'), props)
  document.body.append(element)
  await element.updateComplete
  return element.shadowRoot!
}

const track = (root: ShadowRoot): HTMLElement => root.querySelector('[role="progressbar"]')!
const fill = (root: ShadowRoot): HTMLElement => root.querySelector('.lintje-progress__fill')!

describe('lintje-progress-bar', () => {
  it('reads and reflects state, and is busy without one', async () => {
    const element = document.createElement('lintje-progress-bar')
    document.body.append(element)
    await element.updateComplete
    expect(element.state).toBeUndefined()
    expect(element.shadowRoot!.querySelector('.lintje-progress--busy')).not.toBeNull()
    element.setAttribute('state', 'paused')
    await element.updateComplete
    expect(element.state).toBe('paused')
    expect(element.shadowRoot!.querySelector('.lintje-progress--paused')).not.toBeNull()
    element.state = 'error'
    await element.updateComplete
    expect(element.getAttribute('state')).toBe('error')
  })

  it('writes the value as the width and as aria-valuenow', async () => {
    const root = await mount({ label: 'Transcriberen', detail: '62%', value: 62 })
    expect(track(root).getAttribute('aria-valuenow')).toBe('62')
    expect(track(root).getAttribute('aria-label')).toBe('Transcriberen')
    expect(track(root).getAttribute('aria-valuetext')).toBe('62%')
    expect(fill(root).style.width).toBe('62%')
  })

  it('has no value when the duration is unknown', async () => {
    const root = await mount({ label: 'Wachten op de server' })
    expect(track(root).hasAttribute('aria-valuenow')).toBe(false)
    expect(track(root).classList.contains('is-indeterminate')).toBe(true)
    expect(fill(root).style.width).toBe('')
  })

  it('turns to done at 100 and keeps an explicit state', async () => {
    const done = await mount({ label: 'Klaar', value: 100 })
    expect(done.querySelector('.lintje-progress--done')).not.toBeNull()
    const failed = await mount({ label: 'Afgebroken', value: 100, state: 'error' })
    expect(failed.querySelector('.lintje-progress--error')).not.toBeNull()
  })

  it('stays busy at 100 when the host says so: a full bar without the mark or the word', async () => {
    const root = await mount({ label: 'Stap 3 van 3', value: 100, state: 'busy', hideLabel: true })
    expect(root.querySelector('.lintje-progress--busy')).not.toBeNull()
    expect(root.querySelector('.lintje-progress__mark')).toBeNull()
    expect(track(root).getAttribute('aria-valuetext')).toBeNull()
    expect(fill(root).style.width).toBe('100%')
  })

  it('clamps a value outside 0–100', async () => {
    const root = await mount({ label: 'Te ver', value: 140 })
    expect(fill(root).style.width).toBe('100%')
  })

  it('says done, error and paused in the value text and marks them before the label', async () => {
    const failed = await mount({ label: 'Afgebroken', value: 40, state: 'error' })
    expect(track(failed).getAttribute('aria-valuetext')).toBe('40%, mislukt')
    expect(failed.querySelector('.lintje-progress__label .lintje-progress__mark')).not.toBeNull()

    const paused = await mount({ label: 'Uploaden', detail: '62%', value: 62, state: 'paused' })
    expect(track(paused).getAttribute('aria-valuetext')).toBe('62%, onderbroken')

    const done = await mount({ label: 'Klaar', value: 100, hideLabel: true })
    expect(track(done).getAttribute('aria-valuetext')).toBe('100%, klaar')

    const running = await mount({ label: 'Bezig', value: 30 })
    expect(track(running).hasAttribute('aria-valuetext')).toBe(false)
    expect(running.querySelector('.lintje-progress__mark')).toBeNull()
  })

  it('marks done, error and paused before the track when it has no head', async () => {
    for (const props of [
      { value: 100, hideLabel: true },
      { value: 40, state: 'error', hideLabel: true },
      { value: 40, state: 'paused' },
    ]) {
      const root = await mount({ label: '', ...props })
      expect(root.querySelector('.lintje-progress__row > .lintje-progress__mark')).not.toBeNull()
      expect(root.querySelector('.lintje-progress__row > [role="progressbar"]')).not.toBeNull()
    }
    const busy = await mount({ label: 'Bezig', value: 30, hideLabel: true })
    expect(busy.querySelector('.lintje-progress__row')).toBeNull()
    expect(busy.querySelector('.lintje-progress__mark')).toBeNull()
  })
})

it('says a computed share with one decimal at most', async () => {
  const root = await mount({ label: 'Uploaden', value: 100 / 3, state: 'paused' })
  expect(track(root).getAttribute('aria-valuenow')).toBe('33.3')
  expect(track(root).getAttribute('aria-valuetext')).toBe('33,3%, onderbroken')
})

it('says 100 only when it is', async () => {
  const root = await mount({ label: 'Uploaden', value: 99.96 })
  expect(track(root).getAttribute('aria-valuenow')).toBe('99.9')
})
