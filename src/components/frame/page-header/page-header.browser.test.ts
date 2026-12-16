/** Where a head with tabs sticks: under the shell's bar, else under what the host says stands there. */
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import './page-header'
import '../../layout/tabs/tabs'
import type { LintjePageHeader } from './page-header'

/** A head with tabs on a page without a shell, scrolled; the row of tabs. */
async function scrolled(): Promise<HTMLElement> {
  const header = document.createElement('lintje-page-header') as LintjePageHeader
  header.data = { title: 'Aanvragen' }
  const tabs = document.createElement('lintje-tabs')
  tabs.slot = 'tabs'
  tabs.label = 'Onderdelen'
  tabs.tabs = [
    { value: 'a', label: 'Overzicht' },
    { value: 'b', label: 'Details' },
  ]
  header.append(tabs)
  document.body.append(header)
  document.body.style.height = '4000px'
  await header.updateComplete
  await expect.poll(() => header.style.getPropertyValue('--lintje-page-header-lift')).not.toBe('')
  window.scrollTo(0, 600)
  return tabs
}

afterEach(async () => {
  document.body.replaceChildren()
  document.body.style.height = ''
  document.documentElement.style.removeProperty('--lintje-shell-top')
  window.scrollTo(0, 0)
  await page.viewport(1440, 900)
})

describe('a head with tabs on a page without a shell', () => {
  for (const width of [1280, 390]) {
    it(`keeps its tabs at the top of the window at ${width} px`, async () => {
      await page.viewport(width, 800)
      const tabs = await scrolled()
      await expect.poll(() => Math.round(tabs.getBoundingClientRect().top)).toBe(0)
    })
  }

  it("keeps its tabs under the host's own bar", async () => {
    document.documentElement.style.setProperty('--lintje-shell-top', '40px')
    const tabs = await scrolled()
    await expect.poll(() => Math.round(tabs.getBoundingClientRect().top)).toBe(40)
  })
})
