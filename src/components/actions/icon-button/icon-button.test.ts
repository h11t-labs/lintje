/** The icon button's name: Lintje's tooltip instead of a `title`, and no tip where one is already. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadIcon, putIcons, resetIcons, setIconSource } from '../../../icons/loader'
import './icon-button'
import '../../overlays/tooltip/tooltip'
import type { LintjeIconButton } from './icon-button'
import type { LintjeTooltip } from '../../overlays/tooltip/tooltip'

const GLYPH = { viewBox: '0 0 24 24', body: '<path d="M0 0h24v24H0z"/>', attributes: {} }

afterEach(() => {
  vi.unstubAllGlobals()
  resetIcons()
  document.body.replaceChildren()
})

async function mount(props: Partial<LintjeIconButton>): Promise<LintjeIconButton> {
  const element = Object.assign(document.createElement('lintje-icon-button'), props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const control = (element: LintjeIconButton): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>('button, a')!

const tip = (element: LintjeIconButton): LintjeTooltip | null =>
  element.shadowRoot!.querySelector('lintje-tooltip')

describe('lintje-icon-button, its name', () => {
  it('has no title: the label is the text of its own Lintje tooltip', async () => {
    putIcons([['functioneel-bewerken', GLYPH]])
    const element = await mount({ icon: 'functioneel-bewerken', label: 'Bewerken' })
    expect(control(element).hasAttribute('title')).toBe(false)
    expect(control(element).getAttribute('aria-label')).toBe('Bewerken')
    expect(tip(element)!.text).toBe('Bewerken')
    // The label is already the name: the tip does not repeat it as the description.
    expect(tip(element)!.hasAttribute('no-describe')).toBe(true)
    expect(control(element).hasAttribute('aria-description')).toBe(false)
  })

  it('draws no tooltip of its own inside an outer lintje-tooltip', async () => {
    const outer = document.createElement('lintje-tooltip')
    outer.text = 'Talen omwisselen'
    const element = document.createElement('lintje-icon-button')
    element.label = 'Talen omwisselen'
    outer.append(element)
    document.body.append(outer)
    await element.updateComplete
    expect(tip(element)).toBeNull()
    expect(control(element).hasAttribute('title')).toBe(false)
  })

  it('keeps the tip empty when its icon has no file: the label is the visible text', async () => {
    setIconSource({ base: '/icons/' })
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, text: async () => '' }))
    await loadIcon('functioneel-niet-in-de-bundel')
    const element = await mount({ icon: 'functioneel-niet-in-de-bundel', label: 'Bewerken' })
    expect(control(element).textContent?.trim()).toBe('Bewerken')
    expect(tip(element)!.text).toBe('')
    expect(control(element).hasAttribute('title')).toBe(false)
  })
})
