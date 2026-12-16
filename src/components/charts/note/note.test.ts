/** The note's title is an `h3`, as a tile's, unless the host asks for another level. */
import { afterEach, describe, expect, it } from 'vitest'
import './note'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-note', () => {
  it('takes the heading level a host asks for, h3 when unset', async () => {
    const note = document.createElement('lintje-note')
    note.data = { date: '1 sep', text: 'Tekst.', author: 'Analist' }
    document.body.append(note)
    await note.updateComplete
    expect(note.shadowRoot!.querySelector('h3.lintje-note__title')?.textContent).toBe(
      'Toelichting analist',
    )
    note.level = 4
    await note.updateComplete
    expect(note.shadowRoot!.querySelector('h4.lintje-note__title')).not.toBeNull()
  })

  it('draws nothing without data', async () => {
    const note = document.createElement('lintje-note')
    document.body.append(note)
    await note.updateComplete
    expect(note.shadowRoot!.querySelector('.lintje-note')).toBeNull()
  })

  it('stands in the grid with its span, like a tile', async () => {
    const note = document.createElement('lintje-note')
    note.data = { date: '1 sep', text: 'Tekst.', author: 'Analist', title: 'Uitleg' }
    note.span = 6
    document.body.append(note)
    await note.updateComplete
    expect(note.style.getPropertyValue('--lintje-span')).toBe('6')
    expect(note.shadowRoot!.querySelector('.lintje-note__title')?.textContent).toBe('Uitleg')
    expect(note.shadowRoot!.querySelector('.lintje-note__author')?.textContent).toBe('— Analist')
  })
})
