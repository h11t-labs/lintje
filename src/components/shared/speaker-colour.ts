/**
 * The categorical colours a recording's speakers take, in order of first appearance. Orange is
 * left out: it is the focus ring, and Defensie's primary.
 */
export const SPEAKER_COLOURS = [
  'sky-blue',
  'dark-yellow',
  'pink',
  'mint-green',
  'violet',
  'green',
] as const

/** A speaker past the six colours takes the gray of "other". */
export type SpeakerColour = (typeof SPEAKER_COLOURS)[number] | 'other'

export function speakerColours(turns: readonly { speaker: string }[]): Map<string, SpeakerColour> {
  const colours = new Map<string, SpeakerColour>()
  for (const { speaker } of turns) {
    if (!colours.has(speaker)) colours.set(speaker, SPEAKER_COLOURS[colours.size] ?? 'other')
  }
  return colours
}
