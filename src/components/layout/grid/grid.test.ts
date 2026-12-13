/** The grid hands its column count to its CSS and draws its children through one slot. */
import { afterEach, describe, expect, it } from 'vitest'
import './grid'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-grid', () => {
  it('writes its columns inline, 12 when unset', async () => {
    const grid = document.createElement('lintje-grid')
    document.body.append(grid)
    await grid.updateComplete
    expect(grid.style.getPropertyValue('--lintje-grid-columns')).toBe('12')
    grid.columns = 6
    await grid.updateComplete
    expect(grid.style.getPropertyValue('--lintje-grid-columns')).toBe('6')
  })

  it('takes its items as its own children', async () => {
    const grid = document.createElement('lintje-grid')
    grid.innerHTML = '<p>Eerste</p><p>Tweede</p>'
    document.body.append(grid)
    await grid.updateComplete
    const slot = grid.shadowRoot!.querySelector('slot')!
    expect(slot.assignedElements()).toHaveLength(2)
  })
})
