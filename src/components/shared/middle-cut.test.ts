import { describe, expect, it } from 'vitest'
import { render } from 'lit'
import { renderMiddleCut, splitName } from './middle-cut'

describe('the name cut in the middle', () => {
  it('keeps the last six letters of the stem and the extension', () => {
    expect(splitName('beleidsregel-subsidie-definitief.pdf')).toEqual({
      stem: 'beleidsregel-subsidie-defi',
      tail: 'nitief.pdf',
    })
  })

  it('keeps only the last six letters without an extension', () => {
    expect(splitName('LEESMIJ-EERST')).toEqual({ stem: 'LEESMIJ', tail: '-EERST' })
    expect(splitName('.gitignore')).toEqual({ stem: '.git', tail: 'ignore' })
  })

  it('cuts nothing from a short name', () => {
    expect(splitName('a.pdf')).toEqual({ stem: '', tail: 'a.pdf' })
    expect(splitName('formulier.jpg')).toEqual({ stem: '', tail: 'formulier.jpg' })
  })
})

describe('a cut that falls inside one character', () => {
  it('moves before an emoji, never between the halves of its pair', () => {
    const { stem, tail } = splitName('Vergadering 📎notes.pdf')
    expect(stem).toBe('Vergadering ')
    expect(tail).toBe('📎notes.pdf')
  })

  it('moves before a letter whose accent is written apart', () => {
    const name = 'Notulen résumé.pdf'.normalize('NFD')
    const { stem, tail } = splitName(name)
    expect(stem + tail).toBe(name)
    expect(tail.normalize('NFC')).toBe('ésumé.pdf')
  })
})

describe('the two halves drawn', () => {
  const draw = (name: string): HTMLElement => {
    const block = document.createElement('span')
    render(renderMiddleCut(name), block)
    return block
  }

  it('draws a space on the cut as a no-break space, and hides both halves from a reader', () => {
    const block = draw('Verslag overleg maart.pdf')
    expect(block.textContent).toBe('Verslag overleg\u00A0maart.pdf')
    expect(block.querySelector('.lintje-middle-cut__tail')!.textContent).toBe('\u00A0maart.pdf')
    expect(block.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2)
  })

  it('draws no stem for a name too short to cut', () => {
    const block = draw('a.pdf')
    expect(block.querySelector('.lintje-middle-cut__stem')).toBeNull()
    expect(block.textContent).toBe('a.pdf')
  })
})
