/** Both status blocks take their margin from their own width, never from the screen's. */
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import './error-summary'
import '../../feedback/announcement/announcement'

afterEach(async () => {
  await page.viewport(1440, 900)
  await expect.poll(() => window.innerWidth).toBe(1440)
  document.body.replaceChildren()
})

describe('the margin of a status block', () => {
  for (const [width, padding] of [
    [682, '16px'],
    [480, '12px'],
  ] as const) {
    it(`is ${padding} at ${width}px in the error summary and the announcement, on any screen`, async () => {
      const box = document.body.appendChild(document.createElement('div'))
      box.style.width = `${width}px`
      const summary = box.appendChild(document.createElement('lintje-error-summary'))
      summary.items = [{ message: 'Vul een naam in', field: 'naam' }] as typeof summary.items
      const announcement = box.appendChild(document.createElement('lintje-announcement'))
      announcement.data = { kind: 'warning', title: 'Storing' } as typeof announcement.data
      const margins = (): string[] =>
        [
          summary.shadowRoot!.querySelector('.lintje-error-summary__inner'),
          announcement.shadowRoot!.querySelector('.lintje-announcement__inner'),
        ].map((inner) => (inner ? getComputedStyle(inner).padding : 'not drawn'))
      for (const screen of [760, 1280]) {
        await page.viewport(screen, 900)
        await expect.poll(() => window.innerWidth).toBe(screen)
        await expect.poll(margins).toEqual([padding, padding])
      }
    })
  }
})
