/** The compact foot in a browser: small and on one row, in both house styles. */
import { afterEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import './footer'
import type { LintjeFooter } from './footer'
import { TAB } from '../../../core/test-keys'

async function mount(): Promise<LintjeFooter> {
  const element = Object.assign(document.createElement('lintje-footer'), {
    variant: 'compact',
    data: {
      tagline: 'Datacatalogus — het dataplatform van de organisatie',
      links: [
        { label: 'Privacy', href: '#privacy' },
        { label: 'Toegankelijkheid', href: '#toegankelijkheid' },
      ],
    },
  }) as LintjeFooter
  // In a content column, as on the style guide's page, not across the whole window.
  const column = document.createElement('div')
  column.style.width = '800px'
  column.append(element)
  document.body.append(column)
  await element.updateComplete
  return element
}

const part = (element: LintjeFooter, selector: string): HTMLElement =>
  element.shadowRoot!.querySelector(selector)!

afterEach(async () => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.styleVersion
  await page.viewport(1440, 900)
})

describe('the compact foot', () => {
  it('sets its tagline as small in the new style as in the earlier one', async () => {
    const size = async (style: string) => {
      document.documentElement.dataset.styleVersion = style
      const element = await mount()
      const font = getComputedStyle(part(element, '.lintje-footer__tagline')).fontSize
      document.body.replaceChildren()
      return font
    }
    expect(await size('new')).toBe(await size('classic'))
  })

  it.each(['classic', 'new'])(
    'has its tagline and links on one row in a column at 1440 px, in the %s style',
    async (style) => {
      document.documentElement.dataset.styleVersion = style
      const element = await mount()
      const tagline = part(element, '.lintje-footer__tagline').getBoundingClientRect()
      const links = part(element, '.lintje-footer__bottom').getBoundingClientRect()
      expect(links.left).toBeGreaterThan(tagline.right)
      expect(links.top).toBeLessThan(tagline.bottom)
    },
  )
})

describe('a link whose label wraps', () => {
  it.each(['lintje-footer__link', 'lintje-footer__meta-link'])(
    'keeps its icons on the first line and its height on one: %s',
    async (name) => {
      document.documentElement.dataset.styleVersion = 'new'
      const element = await mount()
      const link = (label: string) => ({ label, href: '#a', external: true })
      element.variant = 'default'
      element.data = {
        columns: [{ heading: 'Over', links: [link('Open data')] }],
        links: [link('Open data')],
      }
      await element.updateComplete
      const single = part(element, `.${name}`).getBoundingClientRect().height
      expect(single).toBeCloseTo(name.endsWith('meta-link') ? 48 : 24, 0)

      element.parentElement!.style.width = '200px'
      const long = link('Toegankelijkheidsverklaring van deze website en van de app')
      element.data = { columns: [{ heading: 'Over', links: [long] }], links: [long] }
      await element.updateComplete
      const anchor = part(element, `.${name}`)
      const box = anchor.getBoundingClientRect()
      expect(box.height).toBeGreaterThan(single + 15)
      const icons = [...anchor.querySelectorAll('svg, .lintje-icon')]
      expect(icons.length).toBeGreaterThan(0)
      for (const icon of icons) {
        const { top, bottom } = icon.getBoundingClientRect()
        expect(Math.abs((top + bottom) / 2 - (box.top + single / 2))).toBeLessThan(2)
      }
    },
  )
})

describe('Naar boven', () => {
  it('scrolls to the top, where the next Tab starts', async () => {
    const first = Object.assign(document.createElement('button'), { textContent: 'Eerste' })
    const room = document.createElement('div')
    room.style.height = '3000px'
    document.body.append(first, room)
    const element = await mount()
    element.backToTop = true
    await element.updateComplete
    window.scrollTo(0, 2500)
    expect(window.scrollY).toBeGreaterThan(1000)
    await userEvent.click(part(element, '.lintje-footer__top'))
    await expect.poll(() => window.scrollY).toBe(0)
    await userEvent.keyboard(TAB)
    expect(document.activeElement).toBe(first)
  })
})
