/**
 * Whether the page's head and a hero in a `lintje-shell` are the band in the primary colour: under
 * a light menu, unless the shell's name bar is already the page's one band.
 */
const BAND = "[data-tone='light']:not([name-bar][layout='top'])"

/** Calls `set` now and whenever the shell changes its answer; stop it with `disconnect()`. */
export function watchBand(shell: Element, set: (band: boolean) => void): MutationObserver {
  const read = (): void => set(shell.matches(BAND))
  read()
  const observer = new MutationObserver(read)
  observer.observe(shell, {
    attributes: true,
    attributeFilter: ['data-tone', 'name-bar', 'layout'],
  })
  return observer
}
