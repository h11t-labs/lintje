/** The zoom stack of the graph and the map: its buttons, its markup and the rules they share. */
import { readFileSync } from 'node:fs'
import { resolve as resolvePath } from 'node:path'
import { render } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderZoomHint, renderZoomStack, zoomButtons } from './zoom-stack'

// Read from disk, not imported: vitest does not run the CSS pipeline.
const css = readFileSync(resolvePath('src/components/shared/zoom-stack.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
)
const noop = { in: () => {}, out: () => {}, home: () => {} }

afterEach(() => {
  document.body.replaceChildren()
})

describe('the zoom stack', () => {
  it('has in, out and back, with the map’s labels unless the element gives its own', () => {
    expect(zoomButtons(noop).map((button) => button.label)).toEqual([
      'Inzoomen',
      'Uitzoomen',
      'Kaart terugzetten',
    ])
    const graph = zoomButtons(noop, { home: 'Tekening terugzetten' })
    expect(graph.map((button) => [button.action, button.label, button.text])).toEqual([
      ['in', 'Inzoomen', '+'],
      ['out', 'Uitzoomen', '−'],
      ['home', 'Tekening terugzetten', 'Terug'],
    ])
    expect(graph[2]!.flip).toBe('horizontal')
  })

  it('draws each button in its tooltip, with the block’s classes and the element’s', () => {
    const act = vi.fn()
    const host = document.createElement('div')
    document.body.append(host)
    render(
      renderZoomStack(
        zoomButtons({ ...noop, out: act }),
        { stack: 'x__zoom', tip: 'x__tip', button: 'x__button' },
        'after',
      ),
      host,
    )
    const stack = host.querySelector('.lintje-zoom-stack.x__zoom')!
    const tips = [...stack.querySelectorAll('lintje-tooltip.lintje-zoom-stack__tip.x__tip')]
    expect(tips.map((tip) => tip.getAttribute('text'))).toEqual([
      'Inzoomen',
      'Uitzoomen',
      'Kaart terugzetten',
    ])
    expect(tips.every((tip) => tip.getAttribute('placement') === 'left')).toBe(true)
    const buttons = stack.querySelectorAll<HTMLButtonElement>(
      '.lintje-zoom-stack__button.x__button',
    )
    expect(buttons[1]!.getAttribute('aria-label')).toBe('Uitzoomen')
    buttons[1]!.click()
    expect(act).toHaveBeenCalledOnce()
    expect(stack.textContent).toContain('after')
  })

  it('shows its hint as a status while there is one', () => {
    const host = document.createElement('div')
    render(renderZoomHint('Gebruik Ctrl + scrollen om te zoomen', 'x__hint'), host)
    const hint = host.querySelector('p.lintje-zoom-hint.x__hint')!
    expect(hint.getAttribute('role')).toBe('status')
    render(renderZoomHint(null, 'x__hint'), host)
    expect(host.querySelector('.lintje-zoom-hint')).toBeNull()
  })

  it('lifts the focused button over its neighbour, so its ring stays whole', () => {
    expect(css).toMatch(/\.lintje-zoom-stack__button:focus-visible\s*\{\s*z-index: 1;\s*\}/)
    // Every button after the first overlaps the one above it by its line.
    expect(css).toMatch(
      /\.lintje-zoom-stack__tip\s*\{[^}]*margin-top: calc\(var\(--zoom-line\) \* -1\)/,
    )
  })

  it('lets the pointer through its hint', () => {
    expect(css).toMatch(/\.lintje-zoom-hint\s*\{[^}]*pointer-events: none;/)
  })
})
