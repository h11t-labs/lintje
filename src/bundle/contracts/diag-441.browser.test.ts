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

  async function bubble(wait: number): Promise<HTMLInputElement> {
    const form = document.createElement('form')
    const input = Object.assign(document.createElement('input'), { required: true })
    form.append(input)
    document.body.append(form)
    await frame()
    form.reportValidity()
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
    else await frame()
    const box = input.getBoundingClientRect()
    LINES.push(`DIAG441 ${server.browser} input box ${Math.round(box.y)}..${Math.round(box.bottom)}`)
    return input
  }

  for (const wait of [0, 300])
    for (const spacer of [0, 10, 25, 50, 100]) {
      it(`bubble kept, wait ${wait}, press at ${spacer} under the input`, async () => {
        await bubble(wait)
        await pressAt(spacer, `bubble wait ${wait}`, (b) => userEvent.click(b))
      })
    }

  it('bubble kept, blur, press at 0 under the input', async () => {
    const input = await bubble(0)
    input.blur()
    await pressAt(0, 'bubble blurred', (b) => userEvent.click(b))
  })

  it('bubble, input removed without blur, press at the same spot', async () => {
    await bubble(0)
    const spacer = document.createElement('div')
    spacer.style.height = '21px'
    document.body.replaceChildren(spacer)
    await pressAt(0, 'bubble anchor removed', (b) => userEvent.click(b))
  })

  it('the frame at the end', () => {
    LINES.push(`DIAG441 ${server.browser} frame ${describeFrame()}`)
  })

  it('reports', () => {
    expect(LINES.join('\n')).toBe('')
  })
})
