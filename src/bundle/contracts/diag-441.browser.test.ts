/** DIAG #441: where does a press land in Firefox, by the height of the button on the page? */
import { afterEach, describe, expect, it } from 'vitest'
import '../../components/inputs/text-input/text-input'
import '../../components/inputs/number-input/number-input'
import { page, server, userEvent } from 'vitest/browser'

const LINES: string[] = []

afterEach(() => {
  document.body.replaceChildren()
})

async function frame(): Promise<void> {
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
}

function describeFrame(): string {
  const el = window.frameElement as HTMLElement | null
  const chain: string[] = []
  for (let at: HTMLElement | null = el; at; at = at.parentElement) {
    const style = getComputedStyle(at)
    if (style.transform !== 'none' || style.zoom !== '1' || style.scale !== 'none')
      chain.push(`${at.tagName}.${at.className}:${style.transform}/${style.zoom}/${style.scale}`)
  }
  const box = el?.getBoundingClientRect()
  return JSON.stringify({
    inner: [innerWidth, innerHeight],
    dpr: devicePixelRatio,
    vv: [visualViewport?.scale, visualViewport?.offsetTop],
    scroll: [scrollX, scrollY],
    frame: box && [box.x, box.y, box.width, box.height],
    frameOwn: el && [el.offsetWidth, el.offsetHeight],
    topInner: [top!.innerWidth, top!.innerHeight],
    chain,
  })
}

async function pressAt(
  spacer: number,
  label: string,
  how: (button: HTMLButtonElement) => Promise<unknown>,
): Promise<void> {
  const gap = Object.assign(document.createElement('div'), { textContent: 'gap' })
  gap.style.height = `${spacer}px`
  const button = Object.assign(document.createElement('button'), { textContent: 'Versturen' })
  document.body.append(gap, button)
  await frame()
  const got: string[] = []
  const log = (event: Event): void => {
    const e = event as PointerEvent
    got.push(`${event.type}@${Math.round(e.clientX)},${Math.round(e.clientY)}:${(event.target as Element).tagName}`)
  }
  const topLog = (event: Event): void => {
    const e = event as PointerEvent
    const t = event.composedPath()[0] as Element
    got.push(`TOP ${event.type}@${Math.round(e.clientX)},${Math.round(e.clientY)}:${t.tagName}.${t.className ?? ''}`)
  }
  window.addEventListener('pointerdown', log, true)
  window.addEventListener('click', log, true)
  let topOk = true
  try {
    top!.addEventListener('pointerdown', topLog, true)
  } catch {
    topOk = false
  }
  const box = button.getBoundingClientRect()
  let error = ''
  try {
    await how(button)
  } catch (thrown) {
    error = String(thrown).slice(0, 120)
  }
  await new Promise((resolve) => setTimeout(resolve, 50))
  window.removeEventListener('pointerdown', log, true)
  window.removeEventListener('click', log, true)
  if (topOk) top!.removeEventListener('pointerdown', topLog, true)
  LINES.push(
    `DIAG441 ${server.browser} ${label} spacer=${spacer} box=${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.width)}x${Math.round(box.height)} ${JSON.stringify(got)} ${error}`,
  )
}

describe('DIAG 441', () => {
  it('the frame', () => {
    LINES.push(`DIAG441 ${server.browser} frame ${describeFrame()}`)
  })

  class Shell extends HTMLElement {
    constructor() {
      super()
      this.attachShadow({ mode: 'open' }).innerHTML = '<input>'
    }
  }
  if (!customElements.get('diag-shell')) customElements.define('diag-shell', Shell)

  async function focusAndRemove(kind: string): Promise<void> {
    if (kind === 'light') {
      const input = document.createElement('input')
      document.body.append(input)
      await frame()
      await userEvent.fill(input, '5')
    } else if (kind === 'shadow') {
      const shell = document.createElement('diag-shell')
      document.body.append(shell)
      await frame()
      await userEvent.fill(shell.shadowRoot!.querySelector('input')!, '5')
    } else {
      const element = Object.assign(document.createElement(kind), { label: 'Veld', name: 'v' })
      document.body.append(element)
      await (element as unknown as { updateComplete: Promise<unknown> }).updateComplete
      await frame()
      const input = (element as unknown as { renderRoot: ShadowRoot }).renderRoot.querySelector('input')!
      await userEvent.fill(input, kind === 'lintje-text-input' ? 'a' : '5')
    }
    document.body.replaceChildren()
    await frame()
  }

  for (const kind of ['light', 'shadow', 'lintje-text-input', 'lintje-number-input']) {
    it(`focus in ${kind}, removed without blur, two presses`, async () => {
      await focusAndRemove(kind)
      await pressAt(100, `${kind} removed, press 1`, (b) => userEvent.click(b))
      await pressAt(10, `${kind} removed, press 2`, (b) => userEvent.click(b))
    })
  }

  it('focus in shadow, removed by the next afterEach: part 1', async () => {
    const shell = document.createElement('diag-shell')
    document.body.append(shell)
    await frame()
    await userEvent.fill(shell.shadowRoot!.querySelector('input')!, '5')
  })

  it('part 2: a press', async () => {
    await pressAt(100, 'shadow removed by afterEach, press 1', (b) => userEvent.click(b))
  })

  it('focus in shadow, blur, removed: press', async () => {
    const shell = document.createElement('diag-shell')
    document.body.append(shell)
    await frame()
    const input = shell.shadowRoot!.querySelector('input')!
    await userEvent.fill(input, '5')
    input.blur()
    document.body.replaceChildren()
    await pressAt(100, 'shadow blurred then removed, press 1', (b) => userEvent.click(b))
  })

  it('focus in shadow, removed, then a fresh focus: press', async () => {
    await focusAndRemove('shadow')
    const other = document.createElement('input')
    document.body.append(other)
    other.focus()
    await pressAt(100, 'shadow removed, other focused, press 1', (b) => userEvent.click(b))
  })

  it('the frame at the end', () => {
    LINES.push(`DIAG441 ${server.browser} frame ${describeFrame()}`)
  })

  it('reports', () => {
    expect(LINES.join('\n')).toBe('')
  })
})
