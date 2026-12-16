/**
 * Every element that follows its newest content (`components/shared/follow.ts`): a reader who
 * scrolls up stands still while it grows, also when the growth comes before the browser has sent
 * the event of that scroll, and also when the scroll comes in the frame of the element's own jump
 * to the end.
 */
import { afterEach, describe, expect, it } from 'vitest'
import '../../components/chat/chat/chat'
import '../../components/content/log-viewer/log-viewer'

interface Followed {
  scroller: HTMLElement
  /** What grows, for a ResizeObserver that runs after the element's own. */
  content: HTMLElement
  /** Adds to the end, without a new conversation turn: that one scrolls to the end on purpose. */
  grow: () => void
}

interface Row {
  name: string
  mount: () => Promise<Followed>
}

const logLines = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `l${index}`,
    time: '10:00:00',
    level: 'info' as const,
    message: `Regel ${index + 1}`,
  }))

const chatTurns = (sentences: number) =>
  Array.from({ length: 6 }, (_, index) => ({
    id: `t${index}`,
    message: { text: `Vraag ${index + 1}` },
    answer:
      index === 5
        ? { state: 'streaming' as const, text: 'Een lang antwoord. '.repeat(sentences) }
        : { state: 'ready' as const, text: 'Een lang antwoord. '.repeat(30) },
  }))

const ROWS: Row[] = [
  {
    name: 'lintje-log-viewer',
    mount: async () => {
      const log = document.createElement('lintje-log-viewer')
      let count = 40
      log.data = { title: 'Import', live: true, entries: logLines(count) }
      document.body.append(log)
      await log.updateComplete
      const scroller = log.shadowRoot!.querySelector<HTMLElement>('.lintje-log-viewer__log')!
      const content = scroller.querySelector<HTMLElement>('.lintje-log-viewer__rows')!
      return {
        scroller,
        content,
        grow: () => (log.data = { ...log.data!, entries: logLines((count += 3)) }),
      }
    },
  },
  {
    name: 'lintje-chat',
    mount: async () => {
      const box = document.body.appendChild(document.createElement('div'))
      box.style.cssText = 'height: 400px; overflow: auto'
      const chat = document.createElement('lintje-chat')
      let sentences = 30
      chat.data = { turns: chatTurns(sentences) }
      box.append(chat)
      await chat.updateComplete
      return {
        scroller: box,
        content: chat,
        grow: () => (chat.data = { turns: chatTurns((sentences += 30)) }),
      }
    },
  },
]

const frames = async (count: number): Promise<void> => {
  for (let frame = 0; frame < count; frame++) await new Promise(requestAnimationFrame)
}

const beyond = (scroller: HTMLElement): number =>
  scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight

/** Mounted and standing at its end, with nothing left to lay out. */
async function settled(row: Row): Promise<Followed> {
  const followed = await row.mount()
  await document.fonts.ready
  await expect.poll(() => followed.scroller.scrollTop).toBeGreaterThan(0)
  await frames(3)
  await expect.poll(() => beyond(followed.scroller)).toBeLessThanOrEqual(8)
  return followed
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('a reader who scrolls up stands still while it grows', () => {
  it.each(ROWS.map((row) => [row.name, row] as const))(
    '%s: growth before the event of the scroll up',
    async (_, row) => {
      const { scroller, grow } = await settled(row)
      scroller.scrollTop = 0
      grow()
      await frames(4)
      expect(scroller.scrollTop).toBe(0)
    },
  )

  it.each(ROWS.map((row) => [row.name, row] as const))(
    '%s: a scroll up in the frame of its own jump to the end',
    async (_, row) => {
      const { scroller, content, grow } = await settled(row)
      const before = scroller.scrollTop
      // Up from the end it jumped to, but below where it stood before the jump.
      await new Promise<void>((resolve) => {
        const watch = new ResizeObserver(() => {
          if (scroller.scrollTop <= before) return
          watch.disconnect()
          scroller.scrollTop = before + 5
          resolve()
        })
        watch.observe(content)
        grow()
      })
      const held = scroller.scrollTop
      await frames(3)
      grow()
      await frames(4)
      expect(scroller.scrollTop).toBe(held)
    },
  )
})
