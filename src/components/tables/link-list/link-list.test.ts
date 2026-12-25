import { afterEach, describe, expect, it, vi } from 'vitest'
import './link-list'
import type { LintjeLinkList } from './link-list'

const ITEMS = [
  { label: 'Subsidie aanvragen', href: '#subsidie' },
  { label: 'Regels voor bomen', href: 'https://example.com/bomen', external: true },
]

async function mount(props: Partial<LintjeLinkList> = {}): Promise<LintjeLinkList> {
  const element = Object.assign(document.createElement('lintje-link-list'), {
    items: ITEMS,
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}
const find = (element: LintjeLinkList, selector: string): HTMLElement | null =>
  element.shadowRoot!.querySelector(selector)
const links = (element: LintjeLinkList): HTMLAnchorElement[] => [
  ...element.shadowRoot!.querySelectorAll<HTMLAnchorElement>('.lintje-link-list__link'),
]

afterEach(() => document.body.replaceChildren())

describe('lintje-link-list', () => {
  it('draws the links as a list, in the host’s order', async () => {
    const element = await mount()
    expect(find(element, 'ul')!.children).toHaveLength(2)
    expect(links(element).map((link) => link.getAttribute('href'))).toEqual([
      '#subsidie',
      'https://example.com/bomen',
    ])
  })

  it('draws nothing without links', async () => {
    const element = await mount({ items: [], heading: 'Direct naar' })
    expect(element.shadowRoot!.querySelector('div, ul, h3')).toBeNull()
  })

  it('is named by its heading, at the level the host asks for', async () => {
    const element = await mount({ heading: 'Direct naar', level: 2, label: 'Iets anders' })
    const list = find(element, 'ul')!
    expect(find(element, 'h2')!.id).toBe(list.getAttribute('aria-labelledby'))
    expect(list.hasAttribute('aria-label')).toBe(false)
  })

  it('is named by its label without a heading', async () => {
    const list = find(await mount({ label: 'Direct naar' }), 'ul')!
    expect(list.getAttribute('aria-label')).toBe('Direct naar')
    expect(list.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('sends a plain click on a link, and lets the host cancel it', async () => {
    const element = await mount()
    const heard = vi.fn((event: Event) => event.preventDefault())
    element.addEventListener('lintje-navigate', heard)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    links(element)[0]!.dispatchEvent(click)
    expect((heard.mock.calls[0]![0] as CustomEvent).detail).toEqual({ href: '#subsidie' })
    expect(click.defaultPrevented).toBe(true)
  })

  it('leaves a link to another site to the browser, in a new tab and said as such', async () => {
    const element = await mount()
    const heard = vi.fn()
    element.addEventListener('lintje-navigate', heard)
    const link = links(element)[1]!
    link.addEventListener('click', (event) => event.preventDefault())
    link.click()
    expect(heard).not.toHaveBeenCalled()
    expect(link.target).toBe('_blank')
    expect(link.textContent).toContain('opent in een nieuw tabblad')
  })

  it('takes one column loose, three on a band, or what the host sets', async () => {
    const columns = (element: LintjeLinkList) =>
      find(element, 'ul')!.style.getPropertyValue('--link-list-columns')
    expect(columns(await mount())).toBe('1')
    expect(columns(await mount({ tone: 'primary' }))).toBe('3')
    expect(columns(await mount({ maxColumns: 2 }))).toBe('2')
    expect(columns(await mount({ tone: 'primary', maxColumns: 4 }))).toBe('3')
  })
})
