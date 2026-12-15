/**
 * "Naar nieuwste" scrolls all the way to the end while the focus moves on, and the question that
 * sticks leaves no gap above it on a page without a shell.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import './chat'
import type { LintjeChat } from './chat'
import { deepActiveElement } from '../../../core/focus'

const page = (): Element => document.scrollingElement!
const beyond = (): number => page().scrollHeight - page().clientHeight - page().scrollTop

const latest = (chat: LintjeChat): HTMLElement | null =>
  chat.renderRoot
    .querySelector('.lintje-chat__latest lintje-button')
    ?.shadowRoot?.querySelector('button') ?? null

/** A conversation the page scrolls, its reader back at the top. */
async function scrolledUp(): Promise<LintjeChat> {
  const chat = document.createElement('lintje-chat')
  chat.data = {
    turns: Array.from({ length: 8 }, (_, index) => ({
      id: `t${index}`,
      message: { text: `Vraag ${index + 1}` },
      answer: { state: 'ready' as const, text: 'Een lang antwoord. '.repeat(120) },
    })),
  }
  document.body.append(chat)
  await chat.updateComplete
  await document.fonts.ready
  await expect.poll(beyond).toBeLessThan(2)
  await expect.poll(() => page().scrollTop).toBeGreaterThan(1000)
  page().scrollTop = 0
  await expect.poll(() => latest(chat)).not.toBeNull()
  return chat
}

afterEach(() => {
  document.body.replaceChildren()
  page().scrollTop = 0
})

describe('"Naar nieuwste"', () => {
  // The tests run with reduced motion; only a smooth scroll can be stopped halfway.
  beforeEach(() => {
    const real = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      real(query.includes('prefers-reduced-motion') ? 'not all' : query),
    )
  })
  afterEach(() => vi.restoreAllMocks())

  it('pressed, reaches the end and puts the focus on the last turn, not in the field', async () => {
    const chat = await scrolledUp()
    await userEvent.click(latest(chat)!)
    await expect.poll(beyond, { timeout: 5000 }).toBeLessThan(2)
    const turns = chat.renderRoot.querySelectorAll('.lintje-chat__turn')
    expect(deepActiveElement()).toBe(turns[turns.length - 1])
    await expect.poll(() => latest(chat)).toBeNull()
  })

  it('from a key, reaches the end and puts the focus in the field', async () => {
    const chat = await scrolledUp()
    latest(chat)!.focus({ preventScroll: true })
    await userEvent.keyboard('{Enter}')
    await expect.poll(beyond, { timeout: 5000 }).toBeLessThan(2)
    expect(deepActiveElement()?.classList.contains('lintje-chat-composer__input')).toBe(true)
  })
})

it('sticks the question to the top of a page without a shell', async () => {
  const chat = await scrolledUp()
  page().scrollTop = 200
  const message = chat.renderRoot.querySelector('.lintje-chat__message')!
  await expect.poll(() => Math.round(message.getBoundingClientRect().top)).toBe(0)
})
