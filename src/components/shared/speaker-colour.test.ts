/** The speakers' colours, shared by the players, the transcript, the avatar and the person rows. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SPEAKER_COLOURS, speakerColours } from './speaker-colour'

describe('speakerColours', () => {
  it('gives each speaker a colour in order of first appearance, past six the gray', () => {
    const turns = [{ speaker: 'A' }, { speaker: 'A' }, { speaker: 'B' }, { speaker: 'A' }]
    expect([...speakerColours(turns)]).toEqual([
      ['A', 'sky-blue'],
      ['B', 'dark-yellow'],
    ])
    const many = Array.from({ length: 8 }, (_, index) => ({ speaker: `S${index}` }))
    expect([...speakerColours(many).values()].slice(5)).toEqual(['green', 'other', 'other'])
  })

  it('leaves orange out: it is the focus ring', () => {
    expect(SPEAKER_COLOURS).not.toContain('orange')
  })

  // components/shared/ sits beneath the categories, and tables/ has no business in content/.
  it.each(['../shared/avatar.ts', '../tables/person/person.ts', '../tables/list/list.ts'])(
    '%s takes the colour from components/shared/, not from a category',
    (file) => {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8')
      expect(source).not.toMatch(/from '[./]*content\//)
    },
  )
})
