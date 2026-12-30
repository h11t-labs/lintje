/**
 * `<lintje-chat-composer>` — the question box: text field, source picker and split send button.
 *
 * The field is plain text; the element never writes markup into it. Terms are marked through the
 * CSS Custom Highlight API, so typing and undo stay the browser's; without it the field is
 * unmarked. The source selection is the host's; the draft, the send key (kept in `localStorage`)
 * and the answer form are the element's own. With `files` it takes attachments — the paperclip,
 * dragging and pasting — and the host keeps them, as with `lintje-file-upload`; a file it refuses
 * itself stays its own and never reaches the host. A question may be only its attachments.
 * `lintje-chat` folds it to one line (`collapsed`) while the assistant asks, on a phone.
 *
 * Events: `lintje-message-send` `{ text, terms, sources, form, attachments }` (`attachments`: the
 * ids of the done files), `lintje-answer-stop`, `lintje-sources-change` `{ ids }`,
 * `lintje-draft-change` `{ text }` (200 ms after the last key), `lintje-files-add` `{ files }`;
 * from its chips `lintje-file-remove` `{ id }`, `lintje-file-cancel` `{ id }` and
 * `lintje-file-retry` `{ id }`; with `variant="edit"` instead `lintje-submit` `{ text, terms }` and
 * `lintje-cancel`. Not composed, for the `lintje-chat` around it: `lintje-composer-expand` and
 * `lintje-composer-collapse` (the folded box opens or folds again).
 */
import {
  html,
  nothing,
  render,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { repeat } from 'lit/directives/repeat.js'
import { LintjeElement, define } from '../../../core/element'
import { holdsFocus } from '../../../core/focus'
import { MediaController } from '../../../core/media'
import { styleProps } from '../../../core/style-props'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../actions/button/button'
import '../../actions/icon-button/icon-button'
import '../../actions/menu-button/menu-button'
import '../../content/attachment/attachment'
import '../../inputs/multiselect/multiselect'
import '../../inputs/radio-group/radio-group'
import type { LintjeMultiselect } from '../../inputs/multiselect/multiselect'
import {
  completions,
  completionEnd,
  completionStart,
  recogniseTerms,
  termWords,
  wordBefore,
} from '../shared/chat-terms'
import {
  carriesFiles,
  dropText,
  limitsText,
  pastedFiles,
  refusal,
  RowFocus,
  rowNews,
  type UploadFile,
} from '../../shared/files'
import { LiveMessage } from '../../shared/live-message'
import keyCss from '../../shared/key.css?inline'
import chatComposerCss from './chat-composer.css?inline'
import frameCss from '../shared/frame.css?inline'
import screenOnlyCss from '../../shared/screen-only.css?inline'
import type {
  ChatAnswerForm,
  ChatDraftTerms,
  ChatSourceData,
  ChatTermData,
  ChatTermRange,
  FilterOption,
} from '../../../types'
import { answerEscape, isFreshEscape } from '../../../core/escape'

export type ChatComposerVariant = 'ask' | 'edit'
export type ChatSendKey = 'enter' | 'ctrl-enter'

const FORMS: FilterOption[] = [
  { value: 'auto', label: 'Automatisch (de assistent kiest)' },
  { value: 'text', label: 'Alleen tekst' },
  { value: 'chart', label: 'Met grafiek' },
  { value: 'table', label: 'Als tabel' },
]
const SEND_KEYS: FilterOption[] = [
  { value: 'enter', label: 'Enter (Shift+Enter: nieuwe regel)' },
  { value: 'ctrl-enter', label: 'Ctrl+Enter (Enter: nieuwe regel)' },
]

const SEND_KEY_STORE = 'lintje-chat-send-key'
const PLACEHOLDER = 'Stel een vraag over de gegevens'

/** The send key in words, in the field's description: the menu that sets it is a popup. */
const SEND_KEY_SAID: Record<ChatSendKey, string> = {
  enter: 'Enter verstuurt, Shift+Enter begint een nieuwe regel.',
  'ctrl-enter': 'Ctrl+Enter verstuurt, Enter begint een nieuwe regel.',
}

function storedSendKey(): ChatSendKey {
  try {
    return localStorage.getItem(SEND_KEY_STORE) === 'ctrl-enter' ? 'ctrl-enter' : 'enter'
  } catch {
    return 'enter'
  }
}

const CERTAIN = 'lintje-term'
const UNCERTAIN = 'lintje-term-uncertain'
const canHighlight = (): boolean =>
  typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined'

function highlight(name: string): Highlight {
  let registered = CSS.highlights.get(name)
  if (!registered) {
    registered = new Highlight()
    CSS.highlights.set(name, registered)
  }
  return registered
}

interface FieldText {
  text: string
  nodes: { node: Text; start: number }[]
}

function readField(input: HTMLElement): FieldText {
  const nodes: FieldText['nodes'] = []
  let text = ''
  const walker = document.createTreeWalker(input, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      nodes.push({ node: node as Text, start: text.length })
      text += (node as Text).data
    } else if ((node as Element).localName === 'br') {
      text += '\n'
    }
  }
  return { text, nodes }
}

function locate(field: FieldText, offset: number): { node: Text; offset: number } | null {
  for (let index = field.nodes.length - 1; index >= 0; index--) {
    const { node, start } = field.nodes[index]
    if (offset >= start && offset <= start + node.data.length)
      return { node, offset: offset - start }
  }
  return null
}

type ComposedSelection = Selection & {
  getComposedRanges?: (...args: unknown[]) => StaticRange[]
}

/**
 * The caret as a range in `root`: WebKit's document selection stops at the host, its composed
 * range reaches into the field. Older WebKit takes the roots as arguments, newer in a dictionary.
 */
function composedCaret(selection: Selection | null, root: ShadowRoot): StaticRange | undefined {
  const composed = selection as ComposedSelection | null
  if (!composed?.getComposedRanges) return undefined
  for (const args of [[{ shadowRoots: [root] }], [root]]) {
    try {
      const range = composed.getComposedRanges(...args)[0]
      if (range && root.contains(range.endContainer)) return range
    } catch {
      /* the other form */
    }
  }
  return undefined
}

interface Caption {
  left: number
  top: number
  kind: string
  certain: boolean
  /** The caret is in its word: it stands whole, over the next caption. */
  current: boolean
  /** The room up to the next caption on the same line; a longer caption is cut. */
  room?: number
}

const renderCaption = (caption: Caption): TemplateResult =>
  html`<span
    class=${classMap({
      'lintje-chat-composer__caption': true,
      'is-uncertain': !caption.certain,
      'is-current': caption.current,
    })}
    ${styleProps({
      left: `${caption.left}px`,
      top: `${caption.top}px`,
      maxWidth: caption.room === undefined ? null : `${caption.room}px`,
    })}
    >${caption.kind}</span
  >`

/** Enter or Tab by itself takes a completion; with another key it does its own work. */
const completes = (event: KeyboardEvent): boolean =>
  (event.key === 'Enter' || event.key === 'Tab') &&
  !(event.isComposing || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)

export class LintjeChatComposer extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(keyCss),
    shadowCss(frameCss),
    shadowCss(chatComposerCss),
    shadowCss(screenOnlyCss),
  ]

  static override properties: PropertyDeclarations = {
    variant: { type: String, reflect: true },
    text: { type: String },
    placeholder: { type: String },
    busy: { type: Boolean, reflect: true },
    recall: { type: String },
    sendKey: { type: String, attribute: 'send-key' },
    form: { type: String },
    sources: { attribute: false },
    vocabulary: { attribute: false },
    draftTerms: { attribute: false },
    sendOnly: { type: Boolean, attribute: 'send-only', reflect: true },
    plain: { type: Boolean },
    accept: { type: String },
    maxSize: { type: Number, attribute: 'max-size' },
    files: { attribute: false },
    hint: { type: String },
    collapsed: { type: Boolean, reflect: true },
    collapsible: { type: Boolean },
    refused: { state: true },
    dragging: { state: true },
    dragCount: { state: true },
    draft: { state: true },
    caret: { state: true },
    completionIndex: { state: true },
    completionOff: { state: true },
  }

  /** `edit` is the frame a sent message is changed in: no picker, no split send. */
  variant: ChatComposerVariant = 'ask'
  /** The text to start from. Setting it again replaces what stands in the field. */
  text: string = ''
  /** Left out or emptied, "Stel een vraag over de gegevens". */
  placeholder: string = PLACEHOLDER
  /** An answer is arriving: "Stoppen" stands in for the send button. */
  busy: boolean = false
  /** The last question, which ↑ brings back into an empty field. */
  declare recall?: string
  /** Shortcut to send: `enter` or `ctrl-enter`; starts with the saved choice or `enter`. */
  sendKey: ChatSendKey = storedSendKey()
  /** What kind of answer the reader asks for; it goes out with the question. */
  form: ChatAnswerForm = 'auto'
  /** Sources given and none `selected`: sending is off. The host sets them again on a change. */
  declare sources?: ChatSourceData[]
  /** The terms marked in the field while the reader types. */
  declare vocabulary?: ChatTermData[]
  /** The host's own reading of the text; it wins while the text is unchanged. */
  declare draftTerms?: ChatDraftTerms
  /**
   * Only "Versturen": no choice of the answer's form, no send key. For a question that is not a
   * conversation with data, such as the one on a start page that searches a catalogue.
   */
  sendOnly: boolean = false
  /** @deprecated The old name of `sendOnly` (`send-only`); it sets that until 1.0.0. */
  declare plain?: boolean
  /** The file chooser's filter and the box's own check: ".pdf,.xlsx" or "image/*". */
  accept: string = ''
  /** The largest file, in bytes. */
  declare maxSize?: number
  /** The host's files for the question being typed. Without it, no paperclip: the box takes no files. */
  declare files?: UploadFile[]
  /** A line in the bar beside the send button; "Kies eerst een bron" and "Wacht op de upload" win. */
  declare hint?: string
  /**
   * One line that opens the box, with how many attachments wait in it; no source picker. A tap
   * asks `lintje-chat` to open it. Only a phone's while the assistant asks.
   */
  collapsed: boolean = false
  /** Open, it offers "Inklappen", which asks `lintje-chat` to fold it again. */
  collapsible: boolean = false

  /** The files the box refused itself: they stay until the reader removes them. */
  refused: UploadFile[] = []
  dragging: boolean = false
  /** How many are dragged: 0 when the browser does not say. */
  dragCount: number = 0
  draft: string = ''
  /** The caret as an offset into the draft. */
  caret: number = 0
  completionIndex: number = 0
  /** The reader dismissed the list, or took from it; typing brings it back. */
  completionOff: boolean = false
  /** The kind under each recognised term, measured after a render and drawn by `paint()`. */
  #captions: Caption[] = []
  #layer: HTMLElement | null = null

  readonly #mobile = new MediaController(this)
  /** Whether the browser keeps the field to plain text by itself. */
  #plain = true
  #ranges: { name: string; range: Range }[] = []
  #resize: ResizeObserver | null = null
  #announce: ReturnType<typeof setTimeout> | undefined
  /** What changed in the attachments: the same news twice, a second failure, is heard twice. */
  readonly #news = new LiveMessage(this)
  /** "Stoppen" and the send button stand in for each other; one leaving with the focus. */
  #refocus = false
  #depth = 0
  #refusedCount = 0
  readonly #rowFocus = new RowFocus()

  private readonly onDragEnter = (event: DragEvent): void => {
    if (!this.takesFiles || !carriesFiles(event)) return
    this.#depth += 1
    this.dragging = true
    this.dragCount = event.dataTransfer?.items?.length ?? 0
  }

  private readonly onDragLeave = (): void => {
    if (!this.dragging) return
    this.#depth = Math.max(0, this.#depth - 1)
    if (this.#depth === 0) this.dragging = false
  }

  private readonly onDragEnd = (): void => {
    this.#depth = 0
    this.dragging = false
  }

  override connectedCallback(): void {
    super.connectedCallback()
    document.addEventListener('dragenter', this.onDragEnter)
    document.addEventListener('dragleave', this.onDragLeave)
    document.addEventListener('drop', this.onDragEnd)
    document.addEventListener('dragend', this.onDragEnd)
    if (!this.hasUpdated) return
    // Moved on the page: the disconnect took the marks and the observer.
    this.#watchSize()
    this.requestUpdate()
  }

  /** Attachments belong to a new question; an edited one keeps those of its message. */
  private get takesFiles(): boolean {
    return this.variant === 'ask' && this.files !== undefined
  }

  private get readyIds(): string[] {
    return (this.files ?? []).filter((file) => file.state === 'done').map((file) => file.id)
  }

  private get uploading(): boolean {
    return (this.files ?? []).some((file) => file.state === 'busy')
  }

  /** Text or a done attachment, nothing still uploading, and a source on. */
  private get canSend(): boolean {
    const content = this.draft.trim() !== '' || this.readyIds.length > 0
    return content && !this.uploading && !this.noSource
  }
  /** The draft came from the host's `text`: the field takes it after the render. */
  #written = false

  private get input(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-chat-composer__input')
  }

  private get selectedIds(): string[] {
    return (this.sources ?? []).filter((source) => source.selected).map((source) => source.id)
  }

  private get noSource(): boolean {
    return this.variant === 'ask' && Boolean(this.sources?.length) && !this.selectedIds.length
  }

  private termsIn(text: string): ChatTermRange[] {
    if (this.draftTerms && this.draftTerms.text === text) return this.draftTerms.ranges
    return recogniseTerms(text, this.vocabulary, this.sources ? this.selectedIds : undefined)
  }

  private get suggestions(): ChatTermData[] {
    if (this.completionOff) return []
    if (this.termsIn(this.draft).some((term) => term.end === this.caret)) return []
    return completions(wordBefore(this.draft, this.caret), this.vocabulary)
  }

  override disconnectedCallback(): void {
    document.removeEventListener('dragenter', this.onDragEnter)
    document.removeEventListener('dragleave', this.onDragLeave)
    document.removeEventListener('drop', this.onDragEnd)
    document.removeEventListener('dragend', this.onDragEnd)
    this.onDragEnd()
    this.clearHighlights()
    this.#resize?.disconnect()
    this.#resize = null
    clearTimeout(this.#announce)
    super.disconnectedCallback()
  }

  protected override firstUpdated(): void {
    const input = this.input
    if (!input) return
    // Without `plaintext-only` the field is rich, so paste and Enter are kept plain by hand.
    if (input.contentEditable !== 'plaintext-only') {
      input.contentEditable = 'true'
      this.#plain = false
    }
    this.#watchSize()
  }

  #watchSize(): void {
    if (this.#resize || !this.input || typeof ResizeObserver === 'undefined') return
    this.#resize = new ResizeObserver(() => this.paint())
    this.#resize.observe(this.input)
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('plain') && this.plain != null) this.sendOnly = this.plain
    if (changed.has('files') || changed.has('refused')) this.#rowFocus.hold(this.chips)
    if (changed.has('files') && changed.get('files') !== undefined) {
      const news = rowNews(changed.get('files') ?? [], this.files ?? [])
      if (news) this.#news.say(news)
    }
    // The host's text becomes the draft before the render; the field takes it after.
    if (changed.has('text') && this.text !== this.draft) {
      this.draft = this.text
      this.caret = this.text.length
      this.#written = true
    }
    if (!changed.has('busy') || changed.get('busy') === undefined) return
    const leaving = this.renderRoot.querySelector(
      this.busy ? '.lintje-chat-composer__send' : '.lintje-chat-composer__stop',
    )
    if (leaving && holdsFocus(leaving)) this.#refocus = true
  }

  protected override updated(): void {
    if (this.#written) {
      this.#written = false
      this.write(this.draft, undefined, false)
    }
    // The cross of the next chip, else the paperclip: never the page.
    this.#rowFocus.restore(this.chips, () => this.focusPaperclip())
    this.paint()
    // The field, where the next question starts; the send button is off while it is empty.
    if (this.#refocus) {
      this.#refocus = false
      this.focus()
    }
  }

  override focus(options?: FocusOptions): void {
    if (this.collapsed && this.variant === 'ask') {
      this.renderRoot.querySelector<HTMLElement>('.lintje-chat-composer__expand')?.focus(options)
      return
    }
    // First, so the caret's own focus finds it there and scrolls nothing.
    this.input?.focus(options)
    this.write(this.draft)
  }

  private get chips(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('.lintje-chat-composer__attachment')]
  }

  private focusPaperclip(): void {
    const clip = this.renderRoot.querySelector<HTMLElement>('.lintje-chat-composer__attach')
    ;(clip?.shadowRoot?.querySelector<HTMLElement>('button') ?? clip)?.focus()
  }

  /** Sends the files that pass with `lintje-files-add` and keeps a chip for those it refuses. */
  add(chosen: File[]): void {
    if (!this.takesFiles || !chosen.length) return
    const passed: File[] = []
    const refused: UploadFile[] = []
    for (const file of chosen) {
      const reason = refusal(file, this.accept, this.maxSize)
      if (!reason) {
        passed.push(file)
        continue
      }
      this.#refusedCount += 1
      refused.push({
        id: `lintje-refused-${this.#refusedCount}`,
        name: file.name,
        size: file.size,
        type: file.type,
        state: 'error',
        message: reason,
      })
    }
    if (refused.length) {
      this.refused = [...this.refused, ...refused]
      this.#news.say(rowNews([], refused, true))
    }
    if (passed.length) this.emit('lintje-files-add', { files: passed })
  }

  private pick(): void {
    this.renderRoot.querySelector<HTMLInputElement>('.lintje-chat-composer__file-input')?.click()
  }

  private onPicked(event: Event): void {
    const input = event.target as HTMLInputElement
    this.add([...(input.files ?? [])])
    input.value = ''
  }

  private onDragOver(event: DragEvent): void {
    if (!this.takesFiles || !carriesFiles(event)) return
    event.preventDefault()
  }

  private onDrop(event: DragEvent): void {
    if (!this.takesFiles || !carriesFiles(event)) return
    event.preventDefault()
    this.onDragEnd()
    this.add([...(event.dataTransfer?.files ?? [])])
  }

  /** A chip of the box's own refusal is the box's alone: its event stops here and the chip goes. */
  private onChipEvent(event: Event): void {
    const { id } = (event as CustomEvent<{ id: string }>).detail
    if (!this.refused.some((file) => file.id === id)) return
    event.stopPropagation()
    this.refused = this.refused.filter((file) => file.id !== id)
  }

  /** Opens the source picker; the start screen's "Wijzigen" asks for it. */
  openSources(): void {
    const picker = this.renderRoot.querySelector<LintjeMultiselect>('lintje-multiselect')
    if (picker) picker.open = true
  }

  private selection(): Selection | null {
    const root = this.renderRoot as ShadowRoot & { getSelection?: () => Selection | null }
    return root.getSelection?.() ?? document.getSelection()
  }

  private read(): void {
    const input = this.input
    if (!input) return
    const field = readField(input)
    // An emptied field keeps a browser line break; it is no text.
    if (field.text === '\n') {
      input.textContent = ''
      field.text = ''
    }
    const selection = this.selection()
    let caret = { node: selection?.focusNode, offset: selection?.focusOffset ?? 0 }
    if (caret.node && !input.contains(caret.node)) {
      const range = composedCaret(selection, this.renderRoot as ShadowRoot)
      if (range) caret = { node: range.endContainer, offset: range.endOffset }
    }
    const focus = field.nodes.find(({ node }) => node === caret.node)
    this.draft = field.text
    this.caret = focus ? focus.start + caret.offset : field.text.length
  }

  private write(text: string, caret: number = text.length, focus: boolean = true): void {
    const input = this.input
    if (!input) return
    if (readField(input).text !== text) input.textContent = text
    if (focus) {
      input.focus()
      const place = locate(readField(input), caret)
      if (place) this.selection()?.collapse(place.node, place.offset)
    }
    this.draft = text
    this.caret = caret
  }

  private onInput(): void {
    this.read()
    this.completionOff = false
    this.completionIndex = 0
    this.announceDraft()
  }

  private announceDraft(): void {
    clearTimeout(this.#announce)
    this.#announce = setTimeout(() => this.emit('lintje-draft-change', { text: this.draft }), 200)
  }

  private onPaste(event: ClipboardEvent): void {
    const files = this.takesFiles ? pastedFiles(event) : []
    if (files.length) {
      event.preventDefault()
      this.add(files)
      return
    }
    if (this.#plain) return
    event.preventDefault()
    document.execCommand('insertText', false, event.clipboardData?.getData('text/plain') ?? '')
  }

  private sends(event: KeyboardEvent): boolean {
    if (event.key !== 'Enter' || event.isComposing) return false
    const modified = event.ctrlKey || event.metaKey
    // A plain box has no menu to show the stored key in, so it keeps to Enter.
    const key = this.sendOnly ? 'enter' : this.sendKey
    return key === 'enter' ? !event.shiftKey && !modified : modified
  }

  private onKeydown(event: KeyboardEvent): void {
    const list = this.suggestions
    if (list.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      this.completionIndex = Math.min(Math.max(this.completionIndex + step, 0), list.length - 1)
    } else if (list.length && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault()
      this.completionIndex = event.key === 'Home' ? 0 : list.length - 1
    } else if (list.length && completes(event)) {
      event.preventDefault()
      this.complete(list[Math.min(this.completionIndex, list.length - 1)])
    } else if (list.length && isFreshEscape(event)) {
      answerEscape(event)
      this.completionOff = true
    } else if (this.sends(event)) {
      event.preventDefault()
      this.send()
    } else if (event.key === 'Enter' && !this.#plain && !event.isComposing) {
      event.preventDefault()
      document.execCommand('insertLineBreak')
    } else if (isFreshEscape(event) && (this.variant === 'edit' || this.busy)) {
      answerEscape(event)
      if (this.variant === 'edit') this.emitLocal('lintje-cancel')
      else if (this.busy) this.emit('lintje-answer-stop')
    } else if (event.key === 'ArrowUp' && this.draft === '' && this.recall) {
      event.preventDefault()
      this.write(this.recall)
    }
  }

  private complete(term: ChatTermData): void {
    const start = completionStart(this.draft, this.caret, term.label)
    const end = completionEnd(this.draft, start, this.caret, term.label)
    const after = this.draft.slice(end).replace(/^ /, '')
    // A comma or a full stop follows the word at once.
    const space = /^[.,;:!?)]/.test(after) ? '' : ' '
    const text = `${this.draft.slice(0, start)}${term.label}${space}${after}`
    this.write(text, start + term.label.length + space.length)
    this.completionOff = true
    this.announceDraft()
  }

  private send(): void {
    const text = this.draft.trim()
    if (this.variant === 'edit') {
      if (text) this.emitLocal('lintje-submit', { text, terms: this.termsFor(text) })
      return
    }
    if (!this.canSend || this.busy) return
    // Emptied with the field, so the host can set the same text again; first, so a text the host
    // sets while it hears the message stands.
    this.text = ''
    this.emit('lintje-message-send', {
      text,
      terms: text ? this.termsFor(text) : [],
      sources: this.selectedIds,
      form: this.form,
      attachments: this.readyIds,
    })
    this.write('')
  }

  private termsFor(text: string): ChatTermRange[] {
    const lead = this.draft.length - this.draft.trimStart().length
    return this.termsIn(this.draft)
      .map((term) => ({ ...term, start: term.start - lead, end: term.end - lead }))
      .filter((term) => term.start >= 0 && term.end <= text.length)
  }

  private clearHighlights(): void {
    if (!canHighlight()) return
    for (const { name, range } of this.#ranges) highlight(name).delete(range)
    this.#ranges = []
  }

  // The browser's nodes change with every key, so the ranges are made again each time.
  private paint(): void {
    const input = this.input
    const box = this.renderRoot.querySelector<HTMLElement>('.lintje-chat-composer__field')
    if (!input || !box || !canHighlight()) return
    this.clearHighlights()
    const field = readField(input)
    const frame = box.getBoundingClientRect()
    const focused = (this.renderRoot as ShadowRoot).activeElement === input
    const captions: Caption[] = []
    for (const term of this.termsIn(field.text)) {
      const from = locate(field, term.start)
      const to = locate(field, term.end)
      if (!from || !to) continue
      const range = new Range()
      range.setStart(from.node, from.offset)
      range.setEnd(to.node, to.offset)
      const name = term.certain === false ? UNCERTAIN : CERTAIN
      highlight(name).add(range)
      this.#ranges.push({ name, range })
      const first = range.getClientRects()[0]
      if (term.kind && first) {
        captions.push({
          left: Math.round(first.left - frame.left + box.scrollLeft),
          top: Math.round(first.top - frame.top + box.scrollTop),
          kind: term.kind,
          certain: term.certain !== false,
          current: focused && this.caret >= term.start && this.caret <= term.end,
        })
      }
    }
    captions.forEach((caption, index) => {
      const next = captions[index + 1]
      if (next && next.top === caption.top && !caption.current) {
        caption.room = Math.max(0, next.left - caption.left - 4)
      }
    })
    // Drawn into their own box, outside the element's render: they follow from a measurement after
    // it, and a reactive property set there would draw the composer twice.
    const layer = this.renderRoot.querySelector<HTMLElement>('.lintje-chat-composer__captions')
    if (!layer) return
    if (layer === this.#layer && JSON.stringify(captions) === JSON.stringify(this.#captions)) return
    this.#layer = layer
    this.#captions = captions
    render(captions.map(renderCaption), layer)
    // A caption that stands whole hides those it reaches on its line: a part of one would read
    // as a word of its own.
    const spans = [...layer.children] as HTMLElement[]
    const current = captions.findIndex((caption) => caption.current)
    const reach = current < 0 ? 0 : captions[current]!.left + spans[current]!.offsetWidth
    captions.forEach((caption, i) => {
      const covered = i > current && current >= 0 && caption.top === captions[current]!.top
      spans[i]?.classList.toggle('is-covered', covered && caption.left < reach)
    })
  }

  private setSendKey(key: ChatSendKey): void {
    this.sendKey = key
    try {
      localStorage.setItem(SEND_KEY_STORE, key)
    } catch {
      /* storage may be blocked */
    }
  }

  protected override render(): TemplateResult {
    const collapsed = this.collapsed && this.variant === 'ask'
    const list = collapsed ? [] : this.suggestions
    const active = Math.min(this.completionIndex, list.length - 1)
    const terms = this.termsIn(this.draft)
    const heard = terms
      .map((term) => {
        const word = this.draft.slice(term.start, term.end)
        const words = termWords(term)
        return words ? `${word} (${words})` : word
      })
      .join(', ')
    return html`<div class="lintje-chat-composer lintje-chat-composer--${this.variant}">
      ${collapsed ? this.renderCollapsed() : nothing}
      ${
        list.length
          ? html`<div
            id="completions"
            class="lintje-chat-composer__completions"
            role="listbox"
            aria-label="Aanvullen"
          >
            ${list.map(
              (term, index) => html`<div
                id="completion-${index}"
                class=${classMap({
                  'lintje-chat-composer__completion': true,
                  'is-active': index === active,
                })}
                role="option"
                aria-selected=${String(index === active)}
                @mousedown=${(event: Event) => event.preventDefault()}
                @click=${() => this.complete(term)}
              >
                <span>${term.label}</span>
                <span class="lintje-chat-composer__completion-kind">${term.kind}</span>
              </div>`,
            )}
          </div>`
          : nothing
      }
      <div
        class="lintje-chat-frame lintje-chat-composer__frame"
        ?hidden=${collapsed}
        @dragover=${this.onDragOver}
        @drop=${this.onDrop}
      >
        ${this.renderAttachments()}
        <div class="lintje-chat-composer__field">
          <div
            class=${classMap({
              'lintje-chat-composer__input': true,
              'is-empty': this.draft === '',
            })}
            contenteditable="plaintext-only"
            role="textbox"
            aria-multiline="true"
            aria-label=${this.variant === 'edit' ? 'Je vraag bewerken' : 'Je vraag'}
            aria-describedby="hint send-key"
            aria-placeholder=${this.placeholderText}
            aria-autocomplete=${this.vocabulary?.length ? 'list' : nothing}
            aria-controls=${list.length ? 'completions' : nothing}
            aria-activedescendant=${list.length ? `completion-${active}` : nothing}
            data-placeholder=${this.placeholderText}
            @input=${this.onInput}
            @keydown=${this.onKeydown}
            @keyup=${this.read}
            @mouseup=${this.read}
            @focus=${this.paint}
            @blur=${this.paint}
            @paste=${this.onPaste}
          ></div>
          <div class="lintje-chat-composer__captions" aria-hidden="true"></div>
        </div>
        <span id="send-key" class="visually-hidden"
          >${SEND_KEY_SAID[this.sendOnly ? 'enter' : this.sendKey]}</span
        >
        <span class="visually-hidden" aria-live="polite">${heard ? `Herkend: ${heard}` : ''}</span>
        <div class="lintje-chat-composer__bar">
          ${this.variant === 'edit' ? this.renderEdit() : this.renderAsk()}
        </div>
        ${this.takesFiles && this.dragging ? this.renderDrop() : nothing}
      </div>
      ${
        this.takesFiles
          ? html`<span class="visually-hidden" role="status">${this.#news.text}</span>`
          : nothing
      }
    </div>`
  }

  // A removed attribute leaves `null`: the field still says what it is for.
  private get placeholderText(): string {
    return this.placeholder || PLACEHOLDER
  }

  /** "Stel een nieuwe vraag · 2 bijlagen": every chip counts, also one busy or refused. */
  private get attachmentCount(): number {
    return this.takesFiles ? (this.files ?? []).length + this.refused.length : 0
  }

  // The open box stays drawn under it, hidden, so the draft and the field's set-up are kept.
  private renderCollapsed(): TemplateResult {
    const count = this.attachmentCount
    const files = count ? `${count} ${count === 1 ? 'bijlage' : 'bijlagen'}` : ''
    return html`<div class="lintje-chat-frame">
        <button
          type="button"
          class="lintje-chat-composer__expand"
          aria-expanded="false"
          aria-label=${files ? `${this.placeholderText}, ${files}` : nothing}
          @click=${() => this.emitLocal('lintje-composer-expand')}
        >
          <span>${files ? `${this.placeholderText} · ${files}` : this.placeholderText}</span>
          ${renderIcon('functioneel-delta-omlaag', {
            size: 16,
            className: 'lintje-chat-composer__expand-icon',
          })}
        </button>
      </div>`
  }

  private renderAttachments(): TemplateResult | typeof nothing {
    const files = this.files ?? []
    const all = [...files, ...this.refused]
    if (!this.takesFiles || !all.length) return nothing
    return html`<ul
      class="lintje-chat-composer__attachments"
      role="list"
      aria-label="Bijlagen bij je vraag"
      @lintje-file-remove=${this.onChipEvent}
      @lintje-file-cancel=${this.onChipEvent}
      @lintje-file-retry=${this.onChipEvent}
    >
      ${repeat(
        all,
        // Keyed, a chip keeps its place and its focus when one above it goes.
        (file, index) => `${index >= files.length ? 'refused' : 'file'}:${file.id}`,
        (file, index) => html`<li class="lintje-chat-composer__attachment-item">
          <lintje-attachment
            class="lintje-chat-composer__attachment"
            data-id=${file.id}
            removable
            ?refused=${index >= files.length}
            .data=${file}
          ></lintje-attachment>
        </li>`,
      )}
    </ul>`
  }

  /** While files hang over the window, the frame is the drop zone of the upload field. */
  private renderDrop(): TemplateResult {
    const limits = limitsText(this.accept, this.maxSize)
    return html`<div class="lintje-chat-composer__drop">
      ${renderIcon('functioneel-upload', { size: 20 })}
      <strong class="lintje-chat-composer__drop-text">${dropText(this.dragCount)}</strong>
      ${limits ? html`<span class="lintje-chat-composer__drop-meta">${limits}</span>` : nothing}
    </div>`
  }

  private renderAsk(): TemplateResult {
    const sources = this.sources ?? []
    const off = !this.canSend
    const hint = this.noSource
      ? 'Kies eerst een bron om een vraag te stellen'
      : this.uploading
        ? 'Wacht op de upload'
        : (this.hint ?? '')
    return html`${
      this.collapsible
        ? html`<lintje-icon-button
            class="lintje-chat-composer__collapse"
            icon="functioneel-delta-omlaag"
            label="Inklappen"
            variant="flat"
            .expanded=${true}
            @click=${() => this.emitLocal('lintje-composer-collapse')}
          ></lintje-icon-button>`
        : nothing
    }${
      this.takesFiles
        ? html`<lintje-icon-button
              class="lintje-chat-composer__attach"
              icon="functioneel-paperclip"
              label="Bijlage toevoegen"
              variant="flat"
              @click=${this.pick}
            ></lintje-icon-button>
            <input
              class="lintje-chat-composer__file-input"
              type="file"
              hidden
              multiple
              tabindex="-1"
              accept=${this.accept || nothing}
              @change=${this.onPicked}
            />`
        : nothing
    }${
      sources.length
        ? html`<lintje-multiselect
            class="lintje-chat-composer__sources"
            label="Bronnen voor je volgende vraag"
            hide-label
            summary="Bronnen: ${this.selectedIds.length} van ${sources.length}"
            .options=${sources.map((source) => ({
              value: source.id,
              label: source.label,
              description: [source.description, source.asOf].filter(Boolean).join(' · '),
            }))}
            .value=${this.selectedIds}
            @lintje-change=${(event: CustomEvent<{ value: string[] }>) => {
              event.stopPropagation()
              this.emit('lintje-sources-change', { ids: event.detail.value })
            }}
          ></lintje-multiselect>`
        : nothing
    }
      <span id="hint" class="lintje-chat-composer__hint" role="status">${hint}</span>
      ${
        this.busy
          ? html`<lintje-button
            class="lintje-chat-composer__stop"
            variant="secondary"
            icon="multimedia-player-stop"
            @click=${() => this.emit('lintje-answer-stop')}
            >Stoppen</lintje-button
          >`
          : this.sendOnly
            ? this.renderPlainSend(off)
            : html`<lintje-menu-button
                class="lintje-chat-composer__send"
                split
                variant="primary"
                label="Versturen"
                leading-icon="functioneel-verzenden"
                accessible-name="Opties bij versturen"
                placement="top-end"
                ?icon-only=${this.#mobile.matches}
                ?action-disabled=${off}
                @lintje-action=${(event: Event) => {
                  event.stopPropagation()
                  this.send()
                }}
                >${this.renderSendOptions()}</lintje-menu-button
              >`
      }`
  }

  /** Only "Versturen", without the arrow: a phone's is the icon alone. */
  private renderPlainSend(off: boolean): TemplateResult {
    return this.#mobile.matches
      ? html`<lintje-icon-button
          class="lintje-chat-composer__send"
          icon="functioneel-verzenden"
          label="Versturen"
          active
          ?disabled=${off}
          @click=${() => this.send()}
        ></lintje-icon-button>`
      : html`<lintje-button
          class="lintje-chat-composer__send"
          variant="primary"
          icon="functioneel-verzenden"
          ?disabled=${off}
          @click=${() => this.send()}
          >Versturen</lintje-button
        >`
  }

  /** The send button's panel: it takes the focus itself when it opens. */
  private renderSendOptions(): TemplateResult {
    return html`<div class="lintje-chat-composer__options" tabindex="-1">
        <lintje-radio-group
          label="Antwoord als"
          .options=${FORMS}
          value=${this.form}
          @lintje-change=${(event: CustomEvent<{ value: ChatAnswerForm }>) => {
            event.stopPropagation()
            this.form = event.detail.value
          }}
        ></lintje-radio-group>
        <lintje-radio-group
          label="Versturen met"
          .options=${SEND_KEYS}
          value=${this.sendKey}
          @lintje-change=${(event: CustomEvent<{ value: ChatSendKey }>) => {
            event.stopPropagation()
            this.setSendKey(event.detail.value)
          }}
        ></lintje-radio-group>
        <div class="lintje-chat-composer__shortcuts">
          <span class="lintje-chat-composer__shortcuts-label">Sneltoetsen</span>
          <dl class="lintje-chat-composer__keys">
            <dt class="lintje-chat-composer__key-name">Vorige vraag terughalen</dt>
            <dd class="lintje-chat-composer__key"><kbd class="lintje-key">↑</kbd></dd>
            <dt class="lintje-chat-composer__key-name">Antwoord stoppen</dt>
            <dd class="lintje-chat-composer__key"><kbd class="lintje-key">Esc</kbd></dd>
          </dl>
        </div>
      </div>`
  }

  private renderEdit(): TemplateResult {
    return html`<span id="hint" class="lintje-chat-composer__hint"></span>
      <lintje-button variant="tertiary" @click=${() => this.emitLocal('lintje-cancel')}
        >Annuleren</lintje-button
      >
      <lintje-button
        variant="primary"
        ?disabled=${this.draft.trim() === ''}
        @click=${() => this.send()}
        >Opnieuw vragen</lintje-button
      >`
  }
}

define('lintje-chat-composer', LintjeChatComposer)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-chat-composer': LintjeChatComposer
  }
}
