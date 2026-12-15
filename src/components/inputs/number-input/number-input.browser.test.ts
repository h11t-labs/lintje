/** Where the value stands: centred between the two buttons, else on the left as in a text field. */
import { afterEach, describe, expect, it } from 'vitest'
import '../text-input/text-input'
import './number-input'

type Field = HTMLElement & { updateComplete: Promise<unknown> }

afterEach(() => {
  document.body.replaceChildren()
})

/** The alignment and the left padding of the native field. */
async function placing(tag: string, props: object = {}): Promise<[string, string]> {
  const element = document.createElement(tag) as Field
  Object.assign(element, { label: 'Veld', ...props })
  document.body.append(element)
  await element.updateComplete
  const style = getComputedStyle(element.shadowRoot!.querySelector('input')!)
  return [style.textAlign, style.paddingLeft]
}

describe('the steps of lintje-number-input', () => {
  it.each(['', 'Klopt niet'])('fill the ends of the frame, with the error "%s"', async (error) => {
    const element = document.createElement('lintje-number-input')
    Object.assign(element, { label: 'Aantal', value: 5, error })
    // A host may set the height a field takes: the tips around the steps pass it on.
    element.style.setProperty('--h-control', '40px')
    document.body.append(element)
    await element.updateComplete
    const root = element.shadowRoot!
    const frame = root.querySelector('.lintje-number-input')!
    const border = parseFloat(getComputedStyle(frame).borderTopWidth)
    const outer = frame.getBoundingClientRect()
    const [down, up] = [...root.querySelectorAll('.lintje-number-input__step')].map((step) =>
      step.getBoundingClientRect(),
    )
    for (const step of [down, up]) {
      expect([step.width, step.top - outer.top, outer.bottom - step.bottom]).toEqual([
        40,
        border,
        border,
      ])
    }
    expect([down.left - outer.left, outer.right - up.right]).toEqual([border, border])
  })
})

describe('the value of lintje-number-input', () => {
  it('is centred between the buttons', async () => {
    expect((await placing('lintje-number-input', { value: 5 }))[0]).toBe('center')
  })

  it.each([
    ['no-stepper', { noStepper: true }],
    ['the older stepper=false', { stepper: false }],
    ['a unit', { noStepper: true, unit: 'km' }],
    ['a prefix', { noStepper: true, prefix: '€' }],
  ])('stands where a text field has it, with %s', async (_, props) => {
    const text = await placing('lintje-text-input', { value: '5' })
    const number = await placing('lintje-number-input', { value: 5, ...props })
    expect(number[1]).toBe(text[1])
    expect(['start', 'left']).toContain(number[0])
  })
})
