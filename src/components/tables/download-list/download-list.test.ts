import { afterEach, describe, expect, it } from 'vitest'
import './download-list'
import type { DownloadItem, LintjeDownloadList } from './download-list'

const ITEMS: DownloadItem[] = [
  {
    title: 'Regenwater in de stad',
    href: 'files/regenwater.pdf',
    format: 'pdf',
    size: 1_250_000,
    pages: 24,
    description: 'Rapport, 12 december 2026',
    versions: [
      { label: 'Toegankelijke versie', href: 'files/regenwater.odt', format: 'ODT', size: 215_000 },
    ],
  },
  { title: 'Metingen per wijk', href: 'files/metingen.ods', format: 'ODS', pages: 1 },
]

async function mount(props: Partial<LintjeDownloadList> = {}): Promise<LintjeDownloadList> {
  const element = Object.assign(document.createElement('lintje-download-list'), {
    items: ITEMS,
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}
const all = (element: LintjeDownloadList, selector: string): HTMLElement[] => [
  ...element.shadowRoot!.querySelectorAll<HTMLElement>(selector),
]

afterEach(() => document.body.replaceChildren())

describe('lintje-download-list', () => {
  it('draws a row per file, its title a link that downloads it', async () => {
    const element = await mount()
    const links = all(element, '.lintje-download-list__link') as HTMLAnchorElement[]
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'files/regenwater.pdf',
      'files/metingen.ods',
    ])
    expect(links.every((link) => link.hasAttribute('download'))).toBe(true)
    expect(links[0]!.textContent).toContain('(downloaden)')
  })

  it('says what the reader gets under the title, and describes the link with it', async () => {
    const element = await mount()
    const [first, second] = all(element, '.lintje-download-list__facts')
    expect(first!.textContent).toBe("PDF · 24 pagina's · 1,2 MB · Rapport, 12 december 2026")
    expect(second!.textContent).toBe('ODS · 1 pagina')
    const link = element.shadowRoot!.querySelector('.lintje-download-list__link')!
    expect(element.shadowRoot!.getElementById(link.getAttribute('aria-describedby')!)).toBe(first)
  })

  it('carries another version as a link under the facts', async () => {
    const element = await mount()
    const [version] = all(element, '.lintje-download-list__version') as HTMLAnchorElement[]
    expect(version!.textContent).toContain('Toegankelijke versie (ODT, 210 kB)')
    expect(version!.getAttribute('href')).toBe('files/regenwater.odt')
  })

  it('names the list by its heading, and draws nothing without files', async () => {
    const element = await mount({ heading: 'Publicaties' })
    const list = element.shadowRoot!.querySelector('ul')!
    expect(
      element.shadowRoot!.getElementById(list.getAttribute('aria-labelledby')!)!.textContent,
    ).toBe('Publicaties')
    const empty = await mount({ items: [], heading: 'Publicaties' })
    expect(empty.shadowRoot!.querySelector('ul, h3')).toBeNull()
  })
})
