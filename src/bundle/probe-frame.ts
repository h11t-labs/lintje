import { commands } from 'vitest/browser'

declare module 'vitest/browser' {
  interface BrowserCommands {
    note: (text: string) => Promise<void>
    poke: (how: string) => Promise<string>
  }
}

const soon = (win: Window, ms: number): Promise<boolean> =>
  new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), ms)
    win.requestAnimationFrame(() => {
      clearTimeout(timer)
      resolve(true)
    })
  })
let stage = ''
export const setStage = (name: string) => void (stage = name)
let dead = false
/** A frame, or a post-mortem when it does not come. */
export async function frame(where: string): Promise<void> {
  if (dead) throw new Error('no frames')
  if (await soon(window, 6000)) return
  const say = (text: string) => commands.note(`${stage} :: ${text}`)
  await say(`NO FRAME in ${where}; visibility ${document.visibilityState} focus ${document.hasFocus()} nodes ${document.querySelectorAll('*').length}`)
  await say(`parent frame: ${await soon(window.parent, 2000)}, own after 2 s: ${await soon(window, 2000)}`)
  for (const how of ['none', 'dirty', 'parent', 'mouse', 'empty', 'screenshot', 'media', 'viewport', 'front']) {
    let result = ''
    if (how === 'dirty') document.body.style.outline = '1px solid red'
    else if (how === 'parent') window.parent.document.body.style.outline = '1px solid red'
    else if (how === 'empty') document.body.replaceChildren()
    else if (how !== 'none') result = await commands.poke(how)
    const alive = await soon(window, 2500)
    await say(`after ${how} ${result}: ${alive ? 'ALIVE' : 'dead'}`)
    if (alive) return
  }
  dead = true
  throw new Error('no frames')
}

