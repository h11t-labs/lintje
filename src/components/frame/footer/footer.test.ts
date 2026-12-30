/** The footer: its line, its columns of links, the fixed links, and what a click on a link sends. */
import { afterEach, describe, expect, it } from 'vitest'
import './footer'
import type { FooterData, LintjeFooter } from './footer'

const DATA: FooterData = {
  tagline: 'Datacatalogus — het dataplatform',
  columns: [
    { heading: 'Catalogus', links: [{ label: 'Dataproducten', href: '/dataproducten' }] },
    { heading: 'Hulp', links: [{ label: 'Contact', href: '/contact' }] },
  ],
  links: [{ label: 'Privacy', href: '/privacy' }],
  note: 'Versie 1.0.0',
}

async function mount(data: FooterData): Promise<LintjeFooter> {
  const element = Object.assign(document.createElement('lintje-footer'), { data })
  document.body.append(element)
  await element.updateComplete
  return element
}

afterEach(() => document.body.replaceChildren())

describe('lintje-footer', () => {
  it('is the page footer, with its line, a heading per column and the fixed links', async () => {
    const root = (await mount(DATA)).shadowRoot!
    expect(root.querySelector('footer')).not.toBeNull()
    expect(root.querySelector('.lintje-footer__tagline')!.textContent).toBe(
      'Datacatalogus — het dataplatform',
    )
    expect([...root.querySelectorAll('h2')].map((node) => node.textContent)).toEqual([
      'Catalogus',
      'Hulp',
    ])
    expect(root.querySelector('.lintje-footer__meta a')!.getAttribute('href')).toBe('/privacy')
    expect(root.querySelector('.lintje-footer__note')!.textContent).toBe('Versie 1.0.0')
  })

  it('sends a plain click on a link as lintje-navigate', async () => {
    const element = await mount(DATA)
    const heard: string[] = []
    element.addEventListener('lintje-navigate', (event) => {
      heard.push((event as CustomEvent<{ href: string }>).detail.href)
      event.preventDefault()
    })
    element.shadowRoot!.querySelector<HTMLAnchorElement>('.lintje-footer__link')!.click()
    expect(heard).toEqual(['/dataproducten'])
  })

  it('in the new style sets a chevron before every column link, and none before a fixed link', async () => {
    expect((await mount(DATA)).shadowRoot!.querySelector('.lintje-footer__link svg')).toBeNull()
    document.documentElement.dataset.styleVersion = 'new'
    try {
      const root = (await mount(DATA)).shadowRoot!
      expect(root.querySelector('.lintje-footer__link svg')).not.toBeNull()
      expect(root.querySelector('.lintje-footer__meta-link svg')).toBeNull()
    } finally {
      delete document.documentElement.dataset.styleVersion
    }
  })

  it('leaves the columns out of the compact foot and keeps the tagline and the fixed links', async () => {
    const element = await mount(DATA)
    element.variant = 'compact'
    await element.updateComplete
    const root = element.shadowRoot!
    expect(root.querySelector('.lintje-footer--compact')).not.toBeNull()
    expect(root.querySelector('.lintje-footer__columns')).toBeNull()
    expect(root.querySelector('.lintje-footer__tagline')).not.toBeNull()
    expect(root.querySelectorAll('.lintje-footer__meta-link')).toHaveLength(1)
  })

  it('draws the compact foot from the compact attribute, and still from variant="compact"', async () => {
    for (const [name, value] of [
      ['compact', ''],
      ['variant', 'compact'],
    ]) {
      const element = document.createElement('lintje-footer')
      element.setAttribute(name, value)
      element.data = DATA
      document.body.append(element)
      await element.updateComplete
      const root = element.shadowRoot!
      expect(root.querySelector('.lintje-footer--compact')).not.toBeNull()
      expect(root.querySelector('.lintje-footer__columns')).toBeNull()
      element.remove()
    }
  })

  it('draws only what it is given', async () => {
    const root = (await mount({ links: [{ label: 'Privacy', href: '/privacy' }] })).shadowRoot!
    expect(root.querySelector('.lintje-footer__tagline')).toBeNull()
    expect(root.querySelector('.lintje-footer__columns')).toBeNull()
    expect(root.querySelector('.lintje-footer__note')).toBeNull()
    expect(root.querySelectorAll('a')).toHaveLength(1)
  })

  it('opens an external link in a new tab, with the mark and the words for a screen reader', async () => {
    const root = (
      await mount({
        links: [{ label: 'Overheid.nl', href: 'https://www.overheid.nl', external: true }],
      })
    ).shadowRoot!
    const link = root.querySelector('a')!
    expect(link.target).toBe('_blank')
    expect(link.rel).toBe('noopener')
    expect(link.querySelector('.lintje-external-mark')).not.toBeNull()
    expect(link.textContent).toContain('opent in een nieuw tabblad')
  })

  it('ends the bottom row in Naar boven, which takes the reader to the top', async () => {
    const element = await mount({ links: [{ label: 'Privacy', href: '/privacy' }] })
    expect(element.shadowRoot!.querySelector('.lintje-footer__top')).toBeNull()
    element.backToTop = true
    await element.updateComplete
    const button = element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-footer__top')!
    expect(button.textContent!.trim()).toBe('Naar boven')
    button.click()
    expect(document.activeElement).toBe(document.body)
  })
})
