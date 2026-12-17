/** Handing the focus on: before a control goes, the focus goes to a place that stays. */
import { afterEach, describe, expect, it } from 'vitest'
import { deepActiveElement, landFocus, passFocus, stopAfter } from './focus'

function button(label: string): HTMLButtonElement {
  const element = document.createElement('button')
  element.textContent = label
  return element
}

afterEach(() => document.body.replaceChildren())

describe('passFocus()', () => {
  it('does nothing while the focus is elsewhere', () => {
    const going = button('Weg')
    const elsewhere = button('Elders')
    const place = button('Buur')
    document.body.append(elsewhere, going, place)
    elsewhere.focus()
    expect(passFocus(going, [place])).toBe(false)
    expect(deepActiveElement()).toBe(elsewhere)
  })

  it('puts the focus on the first place that is on the page and takes it', () => {
    const going = button('Weg')
    const gone = button('Al weg')
    const disabled = Object.assign(button('Uit'), { disabled: true })
    const place = button('Buur')
    document.body.append(going, disabled, place)
    going.focus()
    expect(passFocus(going, [null, gone, disabled, place])).toBe(true)
    expect(deepActiveElement()).toBe(place)
  })

  it('reaches into a shadow root for the first stop of a place that is no stop itself', () => {
    const going = button('Weg')
    const host = document.createElement('div')
    const inner = button('Binnen')
    host.attachShadow({ mode: 'open' }).append(inner)
    document.body.append(going, host)
    going.focus()
    expect(passFocus(going, [host])).toBe(true)
    expect(deepActiveElement()).toBe(inner)
  })

  it('also hands on the focus from inside the element that goes', () => {
    const going = document.createElement('div')
    const inside = button('Binnen')
    going.append(inside)
    const place = button('Buur')
    document.body.append(going, place)
    inside.focus()
    expect(passFocus(going, [place])).toBe(true)
    expect(deepActiveElement()).toBe(place)
  })

  it('without a place, goes to the next Tab stop after the element, never to body', () => {
    const before = button('Voor')
    const going = document.createElement('div')
    const inside = button('Binnen')
    going.append(inside, button('Ook binnen'))
    const after = button('Na')
    document.body.append(before, going, after)
    inside.focus()
    expect(passFocus(going, [button('Niet op de pagina')])).toBe(true)
    expect(deepActiveElement()).toBe(after)
    expect(deepActiveElement()).not.toBe(document.body)
  })

  it('for the last stop of the page, goes to the stop before it', () => {
    const before = button('Voor')
    const going = button('Weg')
    document.body.append(before, going)
    going.focus()
    expect(passFocus(going)).toBe(true)
    expect(deepActiveElement()).toBe(before)
  })

  it('never picks a place inside the element that goes', () => {
    const going = document.createElement('div')
    const inside = button('Binnen')
    const alsoInside = button('Ook binnen')
    going.append(inside, alsoInside)
    const after = button('Na')
    document.body.append(going, after)
    inside.focus()
    expect(passFocus(going, [alsoInside])).toBe(true)
    expect(deepActiveElement()).toBe(after)
  })
})

describe('landFocus()', () => {
  it('lands on the control with the same name in the view drawn in place of the old one', () => {
    const within = document.createElement('div')
    const lost = button('Oud')
    lost.setAttribute('aria-label', 'Alle gegevens van Utrecht')
    within.append(lost)
    document.body.append(within)
    lost.focus()
    lost.remove()
    const first = button('Eerste')
    const twin = button('Nieuw')
    twin.setAttribute('aria-label', 'Alle gegevens van Utrecht')
    within.append(first, twin)
    expect(landFocus(lost, within)).toBe(true)
    expect(deepActiveElement()).toBe(twin)
  })

  it('takes no twin by a name that more than one control bears', () => {
    const within = document.createElement('div')
    const lost = button('Weg')
    lost.setAttribute('aria-label', 'Verwijderen')
    const first = button('Eerste')
    const repeated = [button('Rij 1'), button('Rij 2')]
    for (const row of repeated) row.setAttribute('aria-label', 'Verwijderen')
    within.append(lost)
    document.body.append(within)
    lost.focus()
    lost.remove()
    within.append(first, ...repeated)
    expect(landFocus(lost, within)).toBe(true)
    expect(deepActiveElement()).toBe(first)
  })

  it('without a twin, lands on the first stop in the element', () => {
    const within = document.createElement('div')
    const lost = button('Greep')
    within.append(lost, button('Daarna'))
    document.body.append(within)
    lost.focus()
    lost.remove()
    expect(landFocus(lost, within)).toBe(true)
    expect(deepActiveElement()?.textContent).toBe('Daarna')
  })

  it('leaves a focus that another hand placed, and a control that is still there', () => {
    const within = document.createElement('div')
    const lost = button('Weg')
    const stays = button('Blijft')
    const elsewhere = button('Elders')
    within.append(lost, stays)
    document.body.append(within, elsewhere)
    stays.focus()
    expect(landFocus(stays, within)).toBe(false)
    expect(deepActiveElement()).toBe(stays)
    lost.remove()
    elsewhere.focus()
    expect(landFocus(lost, within)).toBe(false)
    expect(deepActiveElement()).toBe(elsewhere)
  })
})

describe('stopAfter()', () => {
  it('counts a summary and a player with controls, not one taken out of the order', () => {
    const trigger = button('Menu')
    const rest = document.createElement('div')
    rest.innerHTML =
      '<details><summary tabindex="-1">Uit</summary></details><audio></audio>' +
      '<details><summary>Meer</summary></details><video controls></video>'
    document.body.append(trigger, rest)
    const summary = rest.querySelectorAll('summary')[1]!
    expect(stopAfter(trigger, trigger)).toBe(summary)
    expect(stopAfter(summary, summary)).toBe(rest.querySelector('video'))
  })
})
