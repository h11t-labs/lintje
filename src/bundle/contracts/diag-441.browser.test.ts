/** DIAG #441: does a leftover native validation popup swallow the next press in Firefox? */
import { afterEach, describe, expect, it } from 'vitest'

const LINES: string[] = []
import { server, userEvent } from 'vitest/browser'

afterEach(() => {
  document.body.replaceChildren()
})

function deepActive(): HTMLElement | null {
  let at = document.activeElement
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement
  return at as HTMLElement | null
}

async function frame(): Promise<void> {
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
}

async function pressFresh(label: string): Promise<string> {
  const form = document.createElement('form')
  form.addEventListener('submit', (event) => event.preventDefault())
  const button = Object.assign(document.createElement('button'), {
    type: 'submit',
    textContent: 'Versturen',
  })
  form.append(button)
  document.body.append(form)
  await frame()
  const got: string[] = []
  const log = (event: Event): number => got.push(event.type)
  window.addEventListener('pointerdown', log, true)
  window.addEventListener('click', log, true)
  await userEvent.click(button)
  await new Promise((resolve) => setTimeout(resolve, 50))
  window.removeEventListener('pointerdown', log, true)
  window.removeEventListener('click', log, true)
  const line = `DIAG441 ${server.browser} ${label}: ${JSON.stringify(got)}`
  LINES.push(line)
  return line
}

async function invalidForm(how: 'requestSubmit' | 'reportValidity'): Promise<void> {
  const form = document.createElement('form')
  form.addEventListener('submit', (event) => event.preventDefault())
  const input = Object.assign(document.createElement('input'), { required: true, name: 'v' })
  form.append(input)
  document.body.append(form)
  await frame()
  if (how === 'requestSubmit') form.requestSubmit()
  else form.reportValidity()
  await frame()
  LINES.push(`DIAG441 ${server.browser} after ${how}, active: ${deepActive()?.outerHTML}`)
}

describe('DIAG 441', () => {
  it('a press on a clean page', async () => {
    await pressFresh('clean')
  })

  it('a press after requestSubmit on an invalid form, removed without blur', async () => {
    await invalidForm('requestSubmit')
    document.body.replaceChildren()
    await pressFresh('after requestSubmit, no blur, press 1')
    await pressFresh('after requestSubmit, no blur, press 2')
  })

  it('a press after requestSubmit, with a blur before the removal', async () => {
    await invalidForm('requestSubmit')
    deepActive()?.blur()
    document.body.replaceChildren()
    await pressFresh('after requestSubmit, blur, press 1')
  })

  it('a press after reportValidity, removed without blur', async () => {
    await invalidForm('reportValidity')
    document.body.replaceChildren()
    await pressFresh('after reportValidity, no blur, press 1')
    await pressFresh('after reportValidity, no blur, press 2')
  })

  it('a press after reportValidity, kept on the page', async () => {
    await invalidForm('reportValidity')
    await pressFresh('after reportValidity, form kept, press 1')
  })

  it('a press after reportValidity, then Escape', async () => {
    await invalidForm('reportValidity')
    document.body.replaceChildren()
    await userEvent.keyboard('{Escape}')
    await pressFresh('after reportValidity, Escape, press 1')
  })

  it('reports', () => {
    expect(LINES.join('\n')).toBe('')
  })
})
