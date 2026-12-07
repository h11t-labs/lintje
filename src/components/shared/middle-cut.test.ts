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

describe('the two halves drawn', () => {
  it('reads as the name, a space on the cut included', () => {
    const block = document.createElement('span')
    render(renderMiddleCut('Verslag overleg maart.pdf'), block)
    expect(block.textContent).toBe('Verslag overleg maart.pdf')
    expect(block.querySelector('.lintje-middle-cut__tail')!.textContent).toBe(' maart.pdf')
  })

  it('draws no stem for a name too short to cut', () => {
    const block = document.createElement('span')
    render(renderMiddleCut('a.pdf'), block)
    expect(block.querySelector('.lintje-middle-cut__stem')).toBeNull()
    expect(block.textContent).toBe('a.pdf')
  })
})
