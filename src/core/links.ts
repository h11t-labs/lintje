/** True for a plain left click; a modifier or another button is left to the browser. */
export function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
}

/** A click a link opens in a new tab: with a modifier, or with the middle button (`auxclick`). */
export function isNewTabClick(event: MouseEvent): boolean {
  return event.type === 'auxclick' ? event.button === 1 : !isPlainClick(event)
}

/**
 * Whether a click on a row or a card is the end of selecting its text: the reader meant to copy it,
 * not to open. On a link or a button the click is always meant, and so is a key's. Read as text,
 * as `isCollapsed` says nothing about a selection in a shadow root.
 */
export function selectsText(event: MouseEvent): boolean {
  if (event.detail === 0 || !isPlainClick(event)) return false
  const onControl = event
    .composedPath()
    .some((node) => node instanceof Element && node.matches('a, button'))
  return !onControl && Boolean(getSelection()?.toString())
}
