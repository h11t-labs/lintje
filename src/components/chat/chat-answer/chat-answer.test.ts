/**
 * `<lintje-chat-answer>`: an answer is existing blocks with a conversation
 * around them. What is checked is which parts each state draws, and what leaves.
 */
import { describe, expect, it, vi } from 'vitest'
import { deepActiveElement } from '../../../core/focus'
import type { LintjeButton } from '../../actions/button/button'
import './chat-answer'
import type { LintjeChatAnswer } from './chat-answer'
import type { ChatBlock, ChatStripData } from '../../../types'

const STRIP: ChatStripData = { items: [{ key: 'source', label: 'Bron', value: 'Aanvragen' }] }
const BLOCKS: ChatBlock[] = [
  { kind: 'prose', text: 'Een toelichting.' },
  { kind: 'kpi-row', data: { kpis: [{ label: 'Aanvragen', value: '148.230' }] } },
  {
    kind: 'chart',
    data: { chart: { kind: 'bar', labels: ['ma'], values: [1] }, description: 'Per dag.', span: 6 },
  },
  { kind: 'data-table', data: { caption: 'Loketten', columns: [], rows: [], rowKey: 'id' } },
]

async function answer(props: Partial<LintjeChatAnswer>): Promise<LintjeChatAnswer> {
  const element = document.createElement('lintje-chat-answer')
  Object.assign(
    element,
    { lead: 'Het zijn er 148.230.', text: 'Dat is meer dan vorige week.' },
    props,
  )
  document.body.append(element)
  await element.updateComplete
  return element
}

const has = (element: LintjeChatAnswer, selector: string): boolean =>
  element.renderRoot.querySelector(selector) !== null

function heard(name: string): unknown[] {
  const details: unknown[] = []
  document.addEventListener(name, (event) => details.push((event as CustomEvent).detail))
  return details
}

describe('lintje-chat-answer', () => {
  it('opens with the role, hidden, and the first sentence bold', async () => {
    const element = await answer({})
    const text = element.renderRoot.querySelector('lintje-prose')
    expect(text?.querySelector('.visually-hidden')?.textContent).toBe('Assistent: ')
    expect(text?.querySelector('strong')?.textContent).toBe('Het zijn er 148.230.')
    expect(text?.textContent).toContain('Dat is meer dan vorige week.')
  })

  it('draws each block with the tag that already exists', async () => {
    const element = await answer({ blocks: BLOCKS })
    const tags = [
      ...(element.renderRoot.querySelector('.lintje-chat-answer__blocks')?.children ?? []),
    ]
    expect(tags.map((tag) => tag.localName)).toEqual([
      'lintje-prose',
      'lintje-kpi-row',
      'lintje-chart',
      'lintje-data-table',
    ])
    expect(tags[2].getAttribute('span')).toBe('6')
  })

  it("draws a KPI's label as an h3, level with the title of a chart beside it", async () => {
    const element = await answer({ blocks: BLOCKS })
    const row = element.renderRoot.querySelector('lintje-kpi-row')!
    await row.updateComplete
    const kpi = row.shadowRoot!.querySelector('lintje-kpi')!
    await kpi.updateComplete
    expect(kpi.shadowRoot!.querySelector('.lintje-kpi__label')?.localName).toBe('h3')
  })

  it('draws an attachments block as chips in a labelled list, beside the sentence that names them', async () => {
    const element = await answer({
      blocks: [
        { kind: 'prose', text: 'Hier is de tabel als CSV.' },
        {
          kind: 'attachments',
          items: [
            {
              id: 'csv',
              name: 'bezwaren-per-maand.csv',
              size: 4_200,
              state: 'done',
              href: '/a.csv',
              download: true,
            },
            { id: 'bron', name: 'beleidsregel-2026.pdf', detail: 'blz. 4', state: 'done' },
          ],
        },
      ],
    })
    const list = element.renderRoot.querySelector('.lintje-chat-answer__blocks > ul')!
    expect(list.getAttribute('aria-label')).toBe('Bijlagen')
    const chips = [...list.querySelectorAll('li > lintje-attachment')]
    expect(chips.map((chip) => (chip as HTMLElement & { data: { id: string } }).data.id)).toEqual([
      'csv',
      'bron',
    ])
  })

  it('ready: the strip and the actions; follow-ups and retry on the current answer only', async () => {
    const followUps = [{ label: 'En gisteren?' }]
    const older = await answer({ strip: STRIP, followUps })
    expect(has(older, 'lintje-chat-strip[disabled]')).toBe(true)
    expect(has(older, '[label="Antwoord kopiëren"]')).toBe(true)
    expect(has(older, '[label="Opnieuw beantwoorden"]')).toBe(false)
    expect(has(older, 'lintje-chat-suggestions')).toBe(false)
    // The actions are the icon button's one box with its 48 px hit area: no size of their own.
    expect(has(older, '.lintje-chat-answer__actions lintje-icon-button[size]')).toBe(false)

    const current = await answer({ strip: STRIP, followUps, current: true })
    expect(has(current, 'lintje-chat-strip:not([disabled])')).toBe(true)
    expect(has(current, '[label="Opnieuw beantwoorden"]')).toBe(true)
    expect(current.renderRoot.querySelector('lintje-chat-suggestions')?.getAttribute('label')).toBe(
      'Jij, als vervolgvraag',
    )
  })

  it('streaming: busy, a status line that names the step, and nothing to press', async () => {
    const element = await answer({
      state: 'streaming',
      status: 'Cijfers berekenen',
      strip: STRIP,
      current: true,
    })
    expect(element.renderRoot.querySelector('lintje-prose')?.getAttribute('aria-busy')).toBe('true')
    const spinner = element.renderRoot.querySelector('lintje-spinner')
    expect(spinner?.getAttribute('label')).toBe('Cijfers berekenen')
    // The step is a status of its own, so nothing busy may stand around it.
    expect(spinner?.closest('[aria-busy]')).toBeNull()
    expect(has(element, 'lintje-chat-strip')).toBe(false)
    expect(has(element, 'lintje-icon-button')).toBe(false)
  })

  it('with steps: draws them first in its body, in every state, and no ring of its own', async () => {
    const steps = {
      items: [{ label: 'Vraag gelezen' }, { label: 'Cijfers berekenen', state: 'busy' as const }],
    }
    const element = await answer({ state: 'streaming', status: 'Cijfers berekenen', steps })
    const body = element.renderRoot.querySelector('.lintje-chat-answer__body')!
    expect(body.firstElementChild?.localName).toBe('lintje-chat-steps')
    expect(has(element, 'lintje-spinner')).toBe(false)
    element.state = 'error'
    await element.updateComplete
    expect(body.firstElementChild?.localName).toBe('lintje-chat-steps')
  })

  it('with empty steps keeps its own ring, as without them', async () => {
    const element = await answer({
      state: 'streaming',
      status: 'Vraag lezen',
      steps: { items: [] },
    })
    expect(element.renderRoot.querySelector('lintje-spinner')?.getAttribute('label')).toBe(
      'Vraag lezen',
    )
  })

  it('streaming: the log does not read the text; whole sentences are spoken beside it', async () => {
    const element = await answer({ state: 'streaming', lead: 'Het zijn er', text: '' })
    const spoken = (): string[] =>
      [...element.renderRoot.querySelectorAll('[role="status"]:not(lintje-spinner) p')].map(
        (p) => p.textContent ?? '',
      )
    const text = element.renderRoot.querySelector('lintje-prose')
    expect(text?.getAttribute('aria-live')).toBe('off')
    expect(spoken()).toEqual([])

    element.lead = 'Het zijn er 148.230.'
    element.text = 'Dat is meer dan'
    await element.updateComplete
    expect(spoken()).toEqual(['Het zijn er 148.230.'])

    element.text = 'Dat is meer dan vorige week'
    element.state = 'ready'
    await element.updateComplete
    expect(spoken()).toEqual(['Het zijn er 148.230.', 'Dat is meer dan vorige week'])
    // Still off: the log would read the finished text a second time.
    expect(text?.getAttribute('aria-live')).toBe('off')
    // A new sentence is read on its own, not with every sentence before it.
    const region = element.renderRoot.querySelector('[role="status"]:not(lintje-spinner)')
    expect(region?.getAttribute('aria-atomic')).toBe('false')
  })

  it('streaming: text replaced in place is spoken from its start, not from where the old ended', async () => {
    const element = await answer({ state: 'streaming', lead: 'Het zijn er 148.230.', text: 'Dat' })
    const spoken = (): string[] =>
      [...element.renderRoot.querySelectorAll('[role="status"]:not(lintje-spinner) p')].map(
        (p) => p.textContent ?? '',
      )
    expect(spoken()).toEqual(['Het zijn er 148.230.'])

    element.lead = 'Er zijn 12 loketten.'
    element.text = 'Elk'
    await element.updateComplete
    expect(spoken()).toEqual(['Er zijn 12 loketten.'])

    element.text = 'Elk loket is open.'
    element.state = 'ready'
    await element.updateComplete
    expect(spoken()).toEqual(['Er zijn 12 loketten.', 'Elk loket is open.'])
  })

  it('an answer that arrives whole is read by the log and spoken nowhere else', async () => {
    const element = await answer({})
    expect(element.renderRoot.querySelector('lintje-prose')?.hasAttribute('aria-live')).toBe(false)
    expect(element.renderRoot.querySelector('[role="status"]:not(lintje-spinner) p')).toBeNull()
  })

  it('says "Gekopieerd" again on a second copy, and lets it go after a while', async () => {
    vi.useFakeTimers()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    })
    try {
      const element = await answer({})
      const note = (): string =>
        element.renderRoot.querySelector('.lintje-chat-answer__note')?.textContent ?? ''
      const copy = element.renderRoot.querySelector<HTMLElement>('[label="Antwoord kopiëren"]')
      copy?.click()
      await vi.advanceTimersByTimeAsync(0)
      expect(note()).toBe('Gekopieerd')
      copy?.click()
      await vi.advanceTimersByTimeAsync(0)
      expect(note()).toBe('')
      await vi.advanceTimersByTimeAsync(100)
      expect(note()).toBe('Gekopieerd')
      await vi.advanceTimersByTimeAsync(2000)
      expect(note()).toBe('')
    } finally {
      vi.useRealTimers()
    }
  })

  it('stopped: says so, and offers no actions', async () => {
    const element = await answer({ state: 'stopped', current: true })
    expect(element.renderRoot.querySelector('.lintje-chat-answer__stopped')?.textContent).toBe(
      'Antwoord gestopt.',
    )
    expect(has(element, 'lintje-icon-button')).toBe(false)
  })

  it('error: the error announcement, with a retry on the current answer', async () => {
    const retries = heard('lintje-answer-retry')
    const element = await answer({
      state: 'error',
      turnId: 't3',
      current: true,
      error: { text: 'Te laat.' },
    })
    const notice = element.renderRoot.querySelector('lintje-announcement')
    // It failed just now, so the announcement is a live region.
    expect(notice?.data).toMatchObject({ kind: 'error', text: 'Te laat.', live: true })
    const retry = notice?.querySelector<HTMLElement>('lintje-button[slot="action"]')
    expect(retry?.textContent).toContain('Opnieuw proberen')
    retry?.click()
    expect(retries).toEqual([{ turnId: 't3' }])

    const older = await answer({ state: 'error' })
    expect(has(older, 'lintje-button[slot="action"]')).toBe(false)
  })

  it('a question back draws no choices of its own: they stand in the questions box', async () => {
    const clarify = await answer({ state: 'needs-clarification', current: true })
    expect(has(clarify, 'lintje-chat-suggestions')).toBe(false)
    expect('choices' in clarify).toBe(false)
    const scope = await answer({ state: 'out-of-scope', current: true })
    expect(has(scope, 'lintje-chat-suggestions')).toBe(false)
    expect(has(scope, 'lintje-icon-button')).toBe(false)
  })

  it('a thumbs down asks why, and each press is one event', async () => {
    const feedback = heard('lintje-answer-rate')
    const element = await answer({ turnId: 't4' })
    const down = element.renderRoot.querySelector<HTMLElement>('[label="Slecht antwoord"]')
    down?.click()
    await element.updateComplete
    const reasons = element.renderRoot.querySelector('.lintje-chat-answer__reasons')
    expect(reasons?.getAttribute('role')).toBe('group')
    const buttons = reasons?.querySelectorAll<HTMLElement>('lintje-button') ?? []
    expect([...buttons].map((button) => button.textContent?.trim())).toEqual([
      'Klopt niet',
      'Niet wat ik vroeg',
      'Onduidelijk',
    ])
    buttons[0].click()
    await element.updateComplete
    expect(feedback).toEqual([
      { turnId: 't4', rating: 'down', reason: null },
      { turnId: 't4', rating: 'down', reason: 'Klopt niet' },
    ])
    expect(has(element, '.lintje-chat-answer__reasons')).toBe(false)
    expect(element.renderRoot.querySelector('.lintje-chat-answer__note')?.textContent).toBe(
      'Bedankt, doorgegeven.',
    )
  })

  it('a reason chosen by keyboard leaves the focus on the thumb it answers', async () => {
    const element = await answer({})
    const down = element.renderRoot.querySelector<HTMLElement>('[label="Slecht antwoord"]')
    down?.click()
    await element.updateComplete
    const reason = element.renderRoot.querySelector<LintjeButton>(
      '.lintje-chat-answer__reasons lintje-button',
    )
    await reason?.updateComplete
    reason?.shadowRoot?.querySelector<HTMLElement>('button')?.focus()
    expect(deepActiveElement()).toBe(reason?.shadowRoot?.querySelector('button'))
    reason?.click()
    await element.updateComplete
    expect(has(element, '.lintje-chat-answer__reasons')).toBe(false)
    expect(deepActiveElement()).toBe(down?.shadowRoot?.querySelector('button'))
  })
})

describe('an answer given again', () => {
  it('starts without the rating of the one before', async () => {
    const element = await answer({ current: true, turnId: 't1' })
    const thumb = () =>
      element.renderRoot.querySelector<HTMLElement & { pressed?: boolean }>(
        '[label="Slecht antwoord"]',
      )!
    thumb().click()
    await element.updateComplete
    expect(element.rating).toBe('down')
    element.state = 'streaming'
    await element.updateComplete
    element.state = 'ready'
    element.lead = 'Het zijn er 150.000.'
    await element.updateComplete
    expect(element.rating).toBeNull()
    expect(has(element, '.lintje-chat-answer__reasons')).toBe(false)
  })

  it('starts without it too when the host replaces a finished answer at once', async () => {
    const element = await answer({ current: true, turnId: 't1' })
    element.renderRoot.querySelector<HTMLElement>('[label="Slecht antwoord"]')!.click()
    await element.updateComplete
    expect(element.rating).toBe('down')
    element.text = `${element.text} Meer staat in de tabel.`
    await element.updateComplete
    expect(element.rating).toBe('down')
    element.lead = 'Heel iets anders.'
    await element.updateComplete
    expect(element.rating).toBeNull()
  })
})
