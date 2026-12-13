/** The description list: real dt/dd, a dash for a missing value, the change link's name. */
import { describe, expect, it } from 'vitest'
import { render } from 'lit'
import { renderIcon } from '../../../icons/render'
import './description-list'
import type { DescriptionItem, LintjeDescriptionList } from './description-list'

async function mount(items: DescriptionItem[]): Promise<LintjeDescriptionList> {
  const element = document.createElement('lintje-description-list')
  element.items = items
  document.body.append(element)
  await element.updateComplete
  return element
}

describe('lintje-description-list', () => {
  it('draws the shared success glyph', async () => {
    const root = (await mount([{ label: 'Resultaat', value: 'In orde', tone: 'success' }]))
      .shadowRoot!
    const expected = document.createElement('div')
    render(renderIcon('functioneel-cirkel-vinkje'), expected)
    const glyph = root.querySelector(
      '.lintje-description-list__row--success .lintje-description-list__main svg',
    )
    expect(glyph).not.toBeNull()
    expect(glyph!.innerHTML).toBe(expected.querySelector('svg')!.innerHTML)
  })

  it('draws one dt and one dd per pair', async () => {
    const element = await mount([
      { label: 'Categorie', value: 'Veiligheid' },
      { label: 'Datum', value: '3 oktober 2026, 14:35' },
    ])
    const root = element.shadowRoot!
    expect(root.querySelector('dl')).not.toBeNull()
    expect([...root.querySelectorAll('dt')].map((node) => node.textContent)).toEqual([
      'Categorie',
      'Datum',
    ])
    expect(root.querySelectorAll('dd')[0]!.textContent).toContain('Veiligheid')
  })

  it('shows a missing value as a dash, and a 0 as 0', async () => {
    const element = await mount([
      { label: 'Toelichting', value: null },
      { label: 'Bijlagen', value: 0 },
    ])
    const values = element.shadowRoot!.querySelectorAll('dd')
    expect(values[0]!.querySelector('.lintje-description-list__missing')!.textContent).toContain(
      '—',
    )
    expect(values[1]!.querySelector('.lintje-description-list__missing')).toBeNull()
    expect(values[1]!.textContent).toContain('0')
  })

  it('names the change link after its label and hands a plain click to the host', async () => {
    const element = await mount([
      { label: 'Locatie', value: 'Vergaderzaal 2', action: { href: '?stap=2#locatie' } },
    ])
    const link = element.shadowRoot!.querySelector<HTMLAnchorElement>(
      '.lintje-description-list__action',
    )!
    expect(link.textContent).toBe('Wijzigen')
    expect(link.getAttribute('aria-label')).toBe('Locatie wijzigen')
    expect(link.getAttribute('href')).toBe('?stap=2#locatie')

    const details: unknown[] = []
    element.addEventListener('lintje-navigate', (event) =>
      details.push((event as CustomEvent).detail),
    )
    const click = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true })
    link.dispatchEvent(click)
    expect(details).toEqual([{ href: '?stap=2#locatie' }])
    expect(click.defaultPrevented).toBe(false)

    const newTab = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })
    link.dispatchEvent(newTab)
    expect(details).toHaveLength(1)
  })

  it('stands the label above the value with layout="column", and is a grid item', async () => {
    const element = await mount([{ label: 'Categorie', value: 'Veiligheid' }])
    const list = element.shadowRoot!.querySelector('dl')!
    expect(element.layout).toBe('row')
    expect(list.classList.contains('lintje-description-list--column')).toBe(false)

    element.layout = 'column'
    element.span = 4
    await element.updateComplete
    expect(element.getAttribute('layout')).toBe('column')
    expect(list.classList.contains('lintje-description-list--column')).toBe(true)
    expect(element.getAttribute('span')).toBe('4')
    expect(element.style.getPropertyValue('--lintje-span')).toBe('4')
  })

  it('carries a tone as a glyph, what changed as "Aangepast", and a list as tags', async () => {
    const element = await mount([
      { label: 'Sprekers', value: '3, vast', tone: 'changed' },
      { label: 'Microfoon', value: 'Vergaderset (USB)', tone: 'warning' },
      { label: 'Woordenlijsten', tags: ['Afkortingen Rijksoverheid', 'Namen team Planning'] },
    ])
    const root = element.shadowRoot!
    const [speakers, mic, lists] = [...root.querySelectorAll('.lintje-description-list__row')]
    expect(speakers!.classList.contains('lintje-description-list__row--changed')).toBe(true)
    expect(speakers!.textContent).toContain('Aangepast')
    expect(mic!.classList.contains('lintje-description-list__row--warning')).toBe(true)
    expect(mic!.querySelector('.lintje-icon')).not.toBeNull()
    expect(lists!.querySelectorAll('.lintje-tags__tag')).toHaveLength(2)
    expect([...lists!.querySelectorAll('li')].map((tag) => tag.textContent)).toEqual([
      'Afkortingen Rijksoverheid',
      'Namen team Planning',
    ])
  })

  it('draws keys as lintje-key, one per string, and "Geen" without any', async () => {
    const element = await mount([
      { label: 'Opslaan', keys: ['Ctrl', 'S'] },
      { label: 'Niets', keys: [] },
    ])
    const [save, none] = [...element.shadowRoot!.querySelectorAll('.lintje-description-list__row')]
    const keys = [...save!.querySelectorAll('.lintje-description-list__keys lintje-key')]
    expect(keys.map((key) => key.getAttribute('key'))).toEqual(['Ctrl', 'S'])
    await Promise.all(
      keys.map((key) => (key as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete),
    )
    expect(keys[0]!.shadowRoot!.querySelector('kbd.lintje-key')!.textContent).toBe('Ctrl')
    expect(save!.querySelector('li')).toBeNull()
    expect(none!.querySelector('lintje-key')).toBeNull()
    expect(none!.textContent).toContain('Geen')
  })

  it("reads a tone's word before the value, hidden, and none for changed or no tone", async () => {
    const root = (
      await mount([
        { label: 'Microfoon', value: 'Vergaderset', tone: 'warning' },
        { label: 'Sprekers', value: '3, vast', tone: 'changed' },
        { label: 'Taal', value: 'Nederlands' },
      ])
    ).shadowRoot!
    const [mic, speakers, language] = [...root.querySelectorAll('.lintje-description-list__main')]
    const word = mic!.querySelector('.visually-hidden')!
    expect(word.textContent!.trim()).toBe('let op')
    expect(mic!.textContent!.replace(/\s+/g, ' ').trim()).toBe('let op Vergaderset')
    expect(mic!.querySelector('svg')!.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(speakers!.querySelector('.visually-hidden')).toBeNull()
    expect(language!.querySelector('.visually-hidden')).toBeNull()
  })

  it('draws the status dot for a tone without a glyph, with its word', async () => {
    const root = (
      await mount([
        { label: 'Verwerking', value: 'Loopt', tone: 'busy' },
        { label: 'Bron', value: 'Onbekend', tone: 'neutral' },
      ])
    ).shadowRoot!
    const [busy, neutral] = [...root.querySelectorAll('.lintje-description-list__main')]
    expect(busy!.querySelector('.lintje-status__dot--busy')).not.toBeNull()
    expect(busy!.querySelector('.visually-hidden')!.textContent!.trim()).toBe('bezig')
    expect(busy!.querySelector('.lintje-icon')).toBeNull()
    expect(neutral!.querySelector('.lintje-status__dot--neutral')).not.toBeNull()
    expect(neutral!.querySelector('.visually-hidden')!.textContent!.trim()).toBe('onbekend')
  })
})
