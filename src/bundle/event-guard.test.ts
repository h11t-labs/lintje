import { describe, expect, it } from 'vitest'
import { takeBareDetails } from './event-guard'

// Sent on an element outside the page: a listener another file left on `body` hears nothing.
const target = document.createElement('div')

function send(on: EventTarget, type: string, detail?: unknown): void {
  on.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }))
}

describe('the guard on event details', () => {
  it('fails a lintje- event with a bare detail, naming the event and the value', () => {
    takeBareDetails()
    send(target, 'lintje-change', 'rood')
    send(target, 'lintje-change', ['a', 'b'])
    send(target, 'lintje-toggle', false)
    send(target, 'lintje-row-add', 3)
    const found = takeBareDetails()
    expect(found).toHaveLength(4)
    expect(found[0]).toContain('lintje-change')
    expect(found[0]).toContain('"rood"')
    expect(found[1]).toContain('["a","b"]')
    expect(found[2]).toContain('lintje-toggle')
    expect(found[2]).toContain('false')
    expect(found[3]).toContain('lintje-row-add')
    expect(found[3]).toContain('3')
  })

  it('hears an event sent inside a shadow root', () => {
    const host = document.createElement('div')
    const root = host.attachShadow({ mode: 'open' })
    const inner = document.createElement('span')
    root.append(inner)
    send(inner, 'lintje-action', 'weg')
    expect(takeBareDetails()).toEqual([expect.stringContaining('lintje-action')])
  })

  it('passes an object, no detail, null and an event without the prefix', () => {
    send(target, 'lintje-change', { value: 'rood' })
    send(target, 'lintje-close', Object.create(null))
    send(target, 'lintje-close')
    send(target, 'lintje-change', null)
    send(target, 'change', 'rood')
    target.dispatchEvent(new Event('lintje-close'))
    expect(takeBareDetails()).toEqual([])
  })

  it('fails an instance of a class: only a plain object counts', () => {
    send(target, 'lintje-files-add', new Date(0))
    expect(takeBareDetails()).toEqual([expect.stringContaining('a Date')])
  })
})
