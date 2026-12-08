/**
 * An icon with a label keeps its text alternative: while its file loads the empty box is the
 * labelled image, and `<lintje-icon label>` without a file says its label as hidden text.
 */
import { html, nothing, render } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadIcon, resetIcons, setIconSource } from '../../../icons/loader'
import { renderIcon } from '../../../icons/render'
import './icon'
import type { LintjeIcon } from './icon'

const NAME = 'functioneel-niet-in-de-bundel'

beforeEach(() => {
  resetIcons()
  setIconSource({ base: '/icons/' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  resetIcons()
  document.body.innerHTML = ''
})

/** A fetch that never answers: the file stays on its way. */
const loading = (): void => {
  vi.stubGlobal('fetch', () => new Promise(() => {}))
}

/** A fetch that answers 404: the name has no file. */
const absent = async (): Promise<void> => {
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, text: async () => '' }))
  await loadIcon(NAME)
}

function drawn(template: ReturnType<typeof renderIcon>): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  render(template === nothing ? nothing : html`${template}`, host)
  return host
}

async function mount(label?: string): Promise<LintjeIcon> {
  const icon = document.createElement('lintje-icon')
  icon.name = NAME
  if (label) icon.label = label
  document.body.append(icon)
  await icon.updateComplete
  return icon
}

describe('renderIcon while the file loads', () => {
  it('makes the empty box the image with the label', () => {
    loading()
    const box = drawn(renderIcon(NAME, { label: 'Gelukt' })).querySelector('svg')!
    expect(box.classList.contains('lintje-icon--pending')).toBe(true)
    expect(box.getAttribute('role')).toBe('img')
    expect(box.getAttribute('aria-label')).toBe('Gelukt')
    expect(box.hasAttribute('aria-hidden')).toBe(false)
  })

  it('hides the empty box without a label', () => {
    loading()
    const box = drawn(renderIcon(NAME)).querySelector('svg')!
    expect(box.getAttribute('aria-hidden')).toBe('true')
    expect(box.hasAttribute('role')).toBe(false)
  })

  it('draws nothing without a file, so the component shows its own word', async () => {
    await absent()
    expect(renderIcon(NAME, { label: 'Gelukt' })).toBe(nothing)
  })
})

describe('<lintje-icon label>', () => {
  it('carries the label while the file loads', async () => {
    loading()
    const box = (await mount('Gelukt')).shadowRoot!.querySelector('svg')!
    expect(box.getAttribute('role')).toBe('img')
    expect(box.getAttribute('aria-label')).toBe('Gelukt')
  })

  it('says the label as hidden text without a file', async () => {
    await absent()
    const root = (await mount('Gelukt')).shadowRoot!
    expect(root.querySelector('svg')).toBeNull()
    const text = root.querySelector('.visually-hidden')!
    expect(text.textContent).toBe('Gelukt')
  })

  it('draws nothing without a file and without a label: it was decorative', async () => {
    await absent()
    const root = (await mount()).shadowRoot!
    expect(root.querySelector('svg, .visually-hidden')).toBeNull()
  })
})

describe('an icon on a surface', () => {
  const surface = (options: Parameters<typeof renderIcon>[1]): HTMLElement | null =>
    drawn(renderIcon('functioneel-info', options)).querySelector('.lintje-icon-surface')

  it('is an image with the name of its kind, which is the tooltip too', () => {
    const box = surface({ color: 'sky-blue', label: 'Aanvraag', size: 20 })!
    expect(box.getAttribute('role')).toBe('img')
    expect(box.getAttribute('aria-label')).toBe('Aanvraag')
    expect(box.title).toBe('Aanvraag')
    expect(box.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it.each([
    [14, 16, 24],
    [16, 16, 24],
    [18, 20, 32],
    [20, 20, 32],
    [24, 24, 40],
    [32, 32, 48],
    [64, 32, 48],
  ])('draws a glyph of %i as %i on a surface of %i', (size, glyph, box) => {
    const element = surface({ color: 'sky-blue', label: 'Aanvraag', size })!
    expect(element.style.width).toBe(`${box}px`)
    expect(element.style.height).toBe(`${box}px`)
    expect(element.querySelector('svg')!.getAttribute('width')).toBe(String(glyph))
  })

  it('takes white on a dark colour and near-black on a light one', () => {
    const dark = surface({ color: 'violet', label: 'Afspraak' })!
    expect(dark.style.getPropertyValue('--lintje-icon-fill')).toBe('var(--color-chart-violet)')
    expect(dark.style.getPropertyValue('--lintje-icon-ink')).toBe('var(--color-text-on-fill)')
    expect(dark.style.getPropertyValue('--lintje-icon-tint-ink')).toBe('var(--color-chart-violet)')
    const light = surface({ color: 'yellow', label: 'Bericht' })!
    expect(light.style.getPropertyValue('--lintje-icon-ink')).toBe(
      'var(--color-text-on-light-fill)',
    )
    expect(light.style.getPropertyValue('--lintje-icon-tint-ink')).toBe(
      'var(--color-chart-yellow-edge)',
    )
  })

  it('is the neutral surface for `neutral` and for a colour that is no data colour', () => {
    for (const color of ['neutral', 'magenta'] as const) {
      const box = surface({ color: color as 'neutral', label: 'Locatie' })!
      expect(box.classList.contains('lintje-icon-surface--neutral')).toBe(true)
      expect(box.style.getPropertyValue('--lintje-icon-fill')).toBe('')
    }
  })

  it('marks the tint and keeps the class of its place', () => {
    const box = surface({
      color: 'sky-blue',
      variant: 'tint',
      label: 'Aanvraag',
      className: 'here',
    })!
    expect(box.classList.contains('lintje-icon-surface--tint')).toBe(true)
    expect(box.classList.contains('here')).toBe(true)
  })

  it('draws nothing for a name without a file', async () => {
    await absent()
    expect(renderIcon(NAME, { color: 'sky-blue', label: 'Aanvraag' })).toBe(nothing)
  })

  it('warns once for a surface without the name of its kind', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    surface({ color: 'sky-blue', label: 'Aanvraag' })
    expect(warn).not.toHaveBeenCalled()
    surface({ color: 'sky-blue' })
    surface({ color: 'sky-blue' })
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('stands in `<lintje-icon color>`', async () => {
    const icon = document.createElement('lintje-icon')
    icon.name = 'functioneel-info'
    icon.color = 'dark-green'
    icon.variant = 'tint'
    icon.label = 'Locatie'
    document.body.append(icon)
    await icon.updateComplete
    const box = icon.shadowRoot!.querySelector('.lintje-icon-surface')!
    expect(box.classList.contains('lintje-icon-surface--tint')).toBe(true)
    expect(box.getAttribute('aria-label')).toBe('Locatie')
  })
})
