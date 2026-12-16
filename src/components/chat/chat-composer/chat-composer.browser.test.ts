/** The composer's bar as it is drawn: on a phone everything in it stands on one line. */
import { afterEach, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import './chat-composer'
import type { LintjeChatComposer } from './chat-composer'

const SOURCES = ['Aanvragen', 'Wachttijden', 'Afwijzingen', 'Bezetting'].map((label, i) => ({
  id: String(i),
  label,
  selected: i < 2,
}))

afterEach(async () => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.styleVersion
  await page.viewport(1280, 900)
})

it.each(['new', 'classic'])('keeps "Stoppen" beside the sources on a phone (%s)', async (style) => {
  await page.viewport(390, 800)
  document.documentElement.dataset.styleVersion = style
  const element = document.createElement('lintje-chat-composer') as LintjeChatComposer
  // The room a phone of 390 px leaves inside a page's margin and a frame.
  element.style.cssText = 'display: block; width: 316px'
  Object.assign(element, { sources: SOURCES, busy: true })
  document.body.append(element)
  await element.updateComplete
  const top = (selector: string): number =>
    element.renderRoot.querySelector(selector)!.getBoundingClientRect().top
  await expect
    .poll(() =>
      Math.abs(top('.lintje-chat-composer__stop') - top('.lintje-chat-composer__sources')),
    )
    .toBeLessThan(2)
})
