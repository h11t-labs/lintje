import { describe, expect, it, vi } from 'vitest'
import { LINTJE_TAGS } from '../index'

// Serve the same fixtures as the browser without starting a server.
const fixtures = import.meta.glob<string>('/examples/_data/*.json', {
  query: '?raw',
  import: 'default',
})
vi.stubGlobal('fetch', async (url: URL) => {
  const load = fixtures[url.pathname]
  if (!load) throw new Error(url.href)
  return new Response(await load())
})
const { ELEMENTS, nameOf, REFLOWING, NARROW_GUIDE } = await import('./specimens').finally(() =>
  vi.unstubAllGlobals(),
)

it('has every element of the table in the style guide', () => {
  const found = NARROW_GUIDE.map((item) => item.tag)
  expect(REFLOWING.filter((tag) => !found.includes(tag))).toEqual([])
})

// A label is a specimen's title, beside its stage and in "Op deze pagina": short, naming what it
// shows. A colon, a bracket or a comma starts the explanation that belongs in `note`.
const TITLE = /^[^:;(),·]{1,40}$/

it('has specimens for every registered tag', () => {
  const covered = new Set(ELEMENTS.filter((item) => item.specimens.length).map((item) => item.tag))
  expect(LINTJE_TAGS.filter((tag) => !covered.has(tag))).toEqual([])
})

describe('the specimen labels', () => {
  const specimens = ELEMENTS.filter((item) => !item.owner).flatMap((item) =>
    item.specimens.map((specimen) => ({ where: nameOf(item), ...specimen })),
  )

  it('are short titles', () => {
    const long = specimens
      .filter((specimen) => specimen.label && !TITLE.test(specimen.label))
      .map((specimen) => `${specimen.where}: ${specimen.label}`)
    expect(long, long.join('\n')).toHaveLength(0)
  })

  it('leave the explaining to a note in whole sentences', () => {
    const loose = specimens
      .filter((specimen) => specimen.note && !/^[A-Z0-9`'"“].*[.!?]$/su.test(specimen.note))
      .map((specimen) => `${specimen.where}: ${specimen.note}`)
    expect(loose, loose.join('\n')).toHaveLength(0)
  })
})
