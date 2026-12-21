/**
 * How the row of tabs moves to another choice: the line glides to the chosen tab, and in a row of
 * icons the old word closes, the new one opens and the tabs beside them slide along. The row already
 * stands as it will be: only transforms and clips run, so what `foldRow` measures never moves.
 */
import { durationMs } from '../../../core/motion'

const MOTION = 'lintje-tabs'
const SHUT = 'inset(0 100% 0 0)'
const OPEN = 'inset(0 0 0 0)'
const STOPS = '.lintje-tabs__tab:not(.is-folded), .lintje-tabs__more:not(.is-spare)'

interface Span {
  left: number
  width: number
}

interface Stop extends Span {
  /** What the clip leaves of the word; halfway a motion that is a part of it. */
  word: string
  bare: boolean
  /** Where its icon, word and badges stand, from its own left. */
  parts: Map<HTMLElement, number>
}

/** Where everything in the row stands to the eye, also halfway a motion. */
export interface Places {
  line: Span | null
  stops: Map<Element, Stop>
}

const wordOf = (stop: Element): HTMLElement | null => stop.querySelector('.lintje-tabs__label')
const lineOf = (row: Element): HTMLElement | null => row.querySelector('.lintje-tabs__line')
const isBare = (stop: Element): boolean => stop.classList.contains('is-bare')
const running = (element: Element): Animation[] =>
  // happy-dom has no animations.
  element.getAnimations?.().filter((motion) => motion.id === MOTION) ?? []

export function readPlaces(row: HTMLElement): Places {
  const list = row.querySelector('.lintje-tabs__list')!
  // From the start of the row's content, so a scroll between two readings is no move.
  const origin = list.getBoundingClientRect().left - list.scrollLeft
  const span = (element: Element): Span => {
    const { left, width } = element.getBoundingClientRect()
    return { left: left - origin, width }
  }
  const stops = new Map<Element, Stop>()
  let line: Span | null = null
  for (const element of row.querySelectorAll(STOPS)) {
    const word = wordOf(element)
    const bare = isBare(element)
    const place = span(element)
    if (element.classList.contains('is-selected')) line = place
    const parts = [...element.children].filter(
      (part) => part !== word || !bare || element.classList.contains('is-closing'),
    )
    stops.set(element, {
      ...place,
      bare,
      word: word && running(word).length ? getComputedStyle(word).clipPath : bare ? SHUT : OPEN,
      parts: new Map(parts.map((part) => [part as HTMLElement, span(part).left - place.left])),
    })
  }
  const gliding = lineOf(row)
  if (gliding && row.classList.contains('is-gliding')) line = span(gliding)
  return { line, stops }
}

/** The layout a motion runs to; the offsets leave transforms out. */
const targets = new WeakMap<Element, string>()
const layoutOf = (row: Element): string =>
  [...row.querySelectorAll<HTMLElement>(STOPS)]
    .map((stop) => `${stop.id} ${stop.offsetLeft} ${stop.offsetWidth}`)
    .join()

/** Ends a motion whose row has been laid out anew under it, as by another width. */
export function settle(row: Element): void {
  const target = targets.get(row)
  if (target !== undefined && target !== layoutOf(row)) stopGlide(row)
}

/** Puts the row at rest: what moved stands where it was going. */
export function stopGlide(row: Element): void {
  targets.delete(row)
  const word = [...row.querySelectorAll('.lintje-tabs__label')]
  // Every tab: one that has gone into the menu meanwhile moved too.
  const stops = row.querySelectorAll('.lintje-tabs__tab, .lintje-tabs__more')
  for (const element of [lineOf(row), ...stops, ...word]) {
    if (!element) continue
    for (const part of [element, ...element.children])
      for (const motion of running(part)) motion.cancel()
    element.classList.remove('is-closing')
  }
  row.classList.remove('is-gliding')
  // Hidden it still has a box, which could keep a shorter row scrollable.
  lineOf(row)?.style.removeProperty('left')
  lineOf(row)?.style.removeProperty('width')
}

/** Moves the row, at rest, from the places it had to those it has; at once under reduced motion. */
export function glide(row: HTMLElement, from: Places): void {
  const duration = durationMs(row, '--dur-tabs')
  const line = lineOf(row)
  if (!(duration > 0) || !line || typeof line.animate !== 'function') return
  const easing = getComputedStyle(row).getPropertyValue('--ease-in-motion').trim() || 'linear'
  const motions: Animation[] = []
  const run = (element: Element, frames: Keyframe[]): void => {
    motions.push(element.animate(frames, { id: MOTION, duration, easing }))
  }
  const slide = (element: Element, by: number): void => {
    if (Math.abs(by) > 0.5) run(element, [{ translate: `${by}px` }, { translate: '0px' }])
  }
  // Also a word that another choice caught halfway its closing.
  for (const [stop, was] of from.stops)
    stop.classList.toggle('is-closing', isBare(stop) && was.word !== SHUT)
  const to = readPlaces(row)
  for (const [stop, now] of to.stops) {
    const was = from.stops.get(stop)
    if (!was) continue
    slide(stop, was.left - now.left)
    for (const [part, left] of now.parts) {
      const before = was.parts.get(part)
      if (before !== undefined) slide(part, before - left)
    }
    const word = wordOf(stop)
    const rest = now.bare ? SHUT : OPEN
    if (word && was.word !== rest) run(word, [{ clipPath: was.word }, { clipPath: rest }])
  }
  if (from.line && to.line) {
    const by = from.line.left - to.line.left
    const scale = from.line.width / to.line.width
    if (Math.abs(by) > 0.5 || Math.abs(from.line.width - to.line.width) > 0.5) {
      line.style.left = `${to.line.left}px`
      line.style.width = `${to.line.width}px`
      row.classList.add('is-gliding')
      run(line, [{ transform: `translateX(${by}px) scaleX(${scale})` }, { transform: 'none' }])
    }
  }
  if (motions.length) targets.set(row, layoutOf(row))
  // A motion that is stopped has let go of the row already.
  void Promise.all(motions.map((motion) => motion.finished)).then(
    () => stopGlide(row),
    () => {},
  )
}
