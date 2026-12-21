/** The row of a file takes the click for its file, all but the links to its other versions. */
import { afterEach, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import './download-list'

afterEach(() => document.body.replaceChildren())

it.each([1440, 390])(
  'downloads from the whole row, and a version from its own link, at %i px',
  async (width) => {
    await page.viewport(width, 900)
    const element = Object.assign(document.createElement('lintje-download-list'), {
      items: [
        {
          title: 'Jaarverslag',
          href: '#verslag',
          format: 'PDF',
          size: 1_200_000,
          versions: [{ label: 'Toegankelijke versie', href: '#odt', format: 'ODT' }],
        },
      ],
    })
    document.body.append(element)
    await element.updateComplete
    const root = element.shadowRoot!
    const target = (selector: string): string | null | undefined => {
      const box = root.querySelector(selector)!.getBoundingClientRect()
      return root
        .elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        ?.closest('a')
        ?.getAttribute('href')
    }
    expect(target('.lintje-download-list__link')).toBe('#verslag')
    expect(target('.lintje-download-list__facts')).toBe('#verslag')
    expect(target('.lintje-download-list__kind')).toBe('#verslag')
    expect(target('.lintje-download-list__mark')).toBe('#verslag')
    expect(target('.lintje-download-list__version')).toBe('#odt')
  },
)
