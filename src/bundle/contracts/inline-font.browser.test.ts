/**
 * An element that stands in running text takes the letter of that text, like `<mark>`: family,
 * size and style follow the sentence and the reader's text zoom, whatever the base sets on a host.
 */
import { afterEach, describe, expect, it } from 'vitest'
import '../../components/content/highlight/highlight'
import '../../components/tables/person/person'
import '../../components/tables/person-group/person-group'
import type { LintjeElement } from '../../core/element'

const PROPERTIES = ['font-family', 'font-size', 'font-style'] as const

/** One element in a sentence, and the part of its root that carries its words. */
interface Row {
  name: string
  tag: string
  props?: object
  part: string
}

const PEOPLE = [
  { name: 'A. Bakker', initials: 'AB' },
  { name: 'S. Yılmaz', initials: 'SY' },
]

const ROWS: Row[] = [
  ...(['uncertain', 'term', 'match', 'removed', 'added'] as const).map((kind) => ({
    name: `highlight ${kind}`,
    tag: 'lintje-highlight',
    props: { kind },
    part: '.lintje-highlight',
  })),
  {
    name: 'highlight term with an explanation',
    tag: 'lintje-highlight',
    props: { kind: 'term', explanation: 'Woordenlijst: een toelichting' },
    part: '.lintje-highlight',
  },
  { name: 'person', tag: 'lintje-person', props: { person: PEOPLE[0] }, part: '.lintje-person' },
  {
    name: 'person-group',
    tag: 'lintje-person-group',
    props: { people: PEOPLE, label: 'Meelezers' },
    part: '.lintje-person-group',
  },
]

afterEach(() => document.body.replaceChildren())

describe('inline font', () => {
  it.each(ROWS)('$name takes the letter of its text', async ({ tag, props, part }) => {
    const text = document.createElement('p')
    text.style.font = 'italic 22px/1.45 ui-monospace, monospace'
    const element = Object.assign(document.createElement(tag), props) as LintjeElement
    element.textContent = 'woorden'
    text.append('tekst om ', element, ' heen')
    document.body.append(text)
    await element.updateComplete
    const around = getComputedStyle(text)
    const drawn = getComputedStyle(element.shadowRoot!.querySelector(part)!)
    for (const property of PROPERTIES) {
      expect(drawn.getPropertyValue(property), property).toBe(around.getPropertyValue(property))
    }
  })
})
