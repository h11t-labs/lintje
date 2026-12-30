import type { ReactiveControllerHost } from 'lit'

/** How long a copy control says "gekopieerd", and the pause that lets a repeat be heard. */
export const COPIED_FOR = 2000

/** The same words again are no change to a live region: it is emptied for this long first. */
export const ANNOUNCE_GAP = 100

/** What a failed copy says, in the error toast: the reader can still copy by hand. */
export const COPY_FAILED = 'Kopiëren is niet gelukt. Selecteer de tekst en kopieer hem zelf.'

/**
 * Puts text on the clipboard. Rejects when the page has no clipboard (an http page that is not
 * localhost) or the browser refuses: a copy is confirmed only once this resolves.
 */
export async function copyText(text: string): Promise<void> {
  const clipboard = navigator.clipboard
  if (!clipboard?.writeText) throw new Error('no clipboard')
  await clipboard.writeText(text)
}

/**
 * Puts a PNG on the clipboard, rejecting as `copyText` does. The image is asked for only when
 * there is a clipboard, and the item is made at once: Safari keeps the gesture only then.
 */
export async function copyImage(image: () => Promise<Blob>): Promise<void> {
  const clipboard = navigator.clipboard
  if (!clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('no clipboard')
  await clipboard.write([new ClipboardItem({ 'image/png': image() })])
}

/** The confirmation stays visible while a repeated announcement briefly goes silent. */
export class CopyFeedback {
  #timer?: ReturnType<typeof setTimeout>
  #gap?: ReturnType<typeof setTimeout>
  text = ''

  constructor(
    private readonly host: ReactiveControllerHost & { copied: boolean; failed: boolean },
  ) {
    host.addController(this)
  }

  confirm(message: string): void {
    this.#cancel()
    this.host.failed = false
    this.host.copied = true
    this.#timer = setTimeout(() => {
      this.host.copied = false
      this.#say('')
    }, COPIED_FOR)
    if (this.text === message) {
      this.#say('')
      this.#gap = setTimeout(() => this.#say(message), ANNOUNCE_GAP)
    } else this.#say(message)
  }

  #say(text: string): void {
    this.text = text
    this.host.requestUpdate()
  }

  #cancel(): void {
    clearTimeout(this.#timer)
    clearTimeout(this.#gap)
  }

  hostDisconnected(): void {
    this.#cancel()
    this.host.copied = false
    this.text = ''
  }
}
