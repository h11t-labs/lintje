/**
 * `<lintje-tree-view>` — a hierarchy that folds open and shut, one tab stop with roving focus.
 *
 * It fetches nothing: it folds its own copy of `expanded` and reports each fold, so a host that
 * loads children on demand answers with `loading` and then `children`. A node may carry an icon,
 * drawn before its label, and a status at the end of its row, named for a reader.
 *
 * Events: `lintje-node-toggle` `{ id, open }`, `lintje-change` `{ value: string }` (the chosen
 * node's id), `lintje-values-change` `{ [name]: value }` (with a `name`).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { deepActiveElement, passFocus, standsIn } from '../../../core/focus'
import { styleProps } from '../../../core/style-props'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { TONE_ICON } from '../../shared/tone'
import '../../feedback/empty-state/empty-state'
import '../../feedback/spinner/spinner'
import treeViewCss from './tree-view.css?inline'
import { titleWhenCut } from '../../shared/cut-text'
import { onPrintMedia } from '../../../core/print'
import { LIGHT_DATA_COLORS, chartToken, isDataColor } from '../../../tokens/colors'
import type { IconColor } from '../../../types'

/** A light colour takes its edge, as a mark does, to reach 3:1. */
function treeIconColor(color: string | undefined): string | null {
  if (!color || color === 'neutral') return null
  if (color.startsWith('var(')) return color
  if (!isDataColor(color)) return null
  return LIGHT_DATA_COLORS.includes(color) ? `var(--color-chart-${color}-edge)` : chartToken(color)
}

export interface TreeNode {
  id: string
  label: string
  /** An icon file name (`dist-icons/`), drawn between the arrow and the label. Decorative. */
  icon?: string
  /**
   * A data colour (`violet`) or `neutral`: the glyph takes that colour, without a surface; without
   * it muted. A CSS value starting with `var(` is deprecated and passed on as it is until 1.0.0.
   */
  iconColor?: IconColor | string
  /** A status at the end of the row, its words for a reader and in its tooltip. */
  status?: TreeNodeStatus
  /** The children, when the host has them. Present (even empty) makes the node a branch. */
  children?: TreeNode[]
  /** How many children there are, for a shut branch; without `children` a count makes it one. */
  count?: number
  loading?: boolean
}

/**
 * The tones a row's status takes. Each has a shape of its own, so colour never tells two apart:
 * `attention` is a dot, the others the tone's glyph.
 */
export type TreeNodeStatusTone = 'attention' | 'success' | 'warning' | 'error' | 'info'

export interface TreeNodeStatus {
  /** The words of the status: "Geen leidinggevende". */
  label: string
  /** Default `attention`. */
  tone?: TreeNodeStatusTone
}

export interface VisibleRow {
  node: TreeNode
  level: number
  parentId: string | null
}

export function isBranch(node: TreeNode): boolean {
  return node.children !== undefined || (node.count ?? 0) > 0
}

export function visibleRows(
  nodes: readonly TreeNode[],
  open: ReadonlySet<string>,
  level = 1,
  parentId: string | null = null,
): VisibleRow[] {
  const rows: VisibleRow[] = []
  for (const node of nodes) {
    rows.push({ node, level, parentId })
    if (node.children && open.has(node.id)) {
      rows.push(...visibleRows(node.children, open, level + 1, node.id))
    }
  }
  return rows
}

/** The next row after `from` whose label starts with `letter`, wrapping round; or -1. */
export function typeAhead(rows: readonly VisibleRow[], from: number, letter: string): number {
  const wanted = letter.toLocaleLowerCase('nl')
  for (let step = 1; step <= rows.length; step++) {
    const index = (from + step) % rows.length
    if (rows[index]!.node.label.toLocaleLowerCase('nl').startsWith(wanted)) return index
  }
  return -1
}

export class LintjeTreeView extends LintjeElement {
  static override styles = [iconStyles, shadowCss(treeViewCss)]

  static override properties: PropertyDeclarations = {
    nodes: { attribute: false },
    expanded: { attribute: false },
    selectedId: { type: String, attribute: 'selected-id' },
    name: { type: String },
    label: { type: String },
    emptyText: { type: String, attribute: 'empty-text' },
    open: { state: true },
    focusId: { state: true },
  }

  /** Root nodes, with each node's descendants nested under it. */
  nodes: TreeNode[] = []
  /** The host's open branches. The element folds its own copy. */
  expanded: string[] = []
  /** ID of the selected node; unset starts with no selection. */
  declare selectedId?: string
  /** The filter key. Without it a choice is only told to the component that drew the tree. */
  name: string = ''
  /** The tree's accessible name; without it "Boomstructuur", which says little: give one. */
  declare label?: string
  /** The line that stands without nodes. */
  emptyText: string = 'Er is hier nog niets.'
  protected open: Set<string> = new Set()
  protected focusId: string | null = null

  /** Set when the item with the focus is gone from the rows: `updated()` focuses the stop. */
  #refocus = false

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('expanded')) this.open = new Set(this.expanded)
    if (changed.has('nodes') || changed.has('expanded')) this.keepFocus()
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (!this.#refocus) return
    this.#refocus = false
    this.renderRoot.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')?.focus()
  }

  /**
   * The host folds, takes away or moves the item with the focus: the focus goes to the item where
   * it now stands, else to the nearest branch still shown that holds it, else to the tree's stop,
   * never to `body`. Read from the old DOM, as the ids are what count: Lit reuses an `<li>` by
   * place, for another node.
   */
  private keepFocus(): void {
    const active = deepActiveElement()
    if (!active || !standsIn(active, this)) return
    const item = active.closest<HTMLElement>('[role="treeitem"]')
    const rows = this.rows
    const shown = (id: string | undefined): boolean => rows.some((row) => row.node.id === id)
    if (!item) return
    // Still shown, but maybe in another `<li>` now: focus it again where it lands.
    if (shown(item.dataset.id)) {
      this.focusId = item.dataset.id!
      this.#refocus = true
      return
    }
    // An empty tree keeps no item to land on.
    if (!rows.length) {
      passFocus(this)
      return
    }
    const branches: string[] = []
    for (let at = item.parentElement?.closest<HTMLElement>('[role="treeitem"]'); at;) {
      if (at.dataset.id) branches.push(at.dataset.id)
      at = at.parentElement?.closest<HTMLElement>('[role="treeitem"]')
    }
    this.focusId = branches.find(shown) ?? this.tabStop(rows)
    this.#refocus = true
  }

  private get rows(): VisibleRow[] {
    return visibleRows(this.nodes, this.open)
  }

  /** On paper every branch whose children are known stands open; the host's state stays. */
  #printing = false
  #offPrint: (() => void) | null = null

  override connectedCallback(): void {
    super.connectedCallback()
    // Drawn at once: the paper is laid out before a queued update would land.
    this.#offPrint = onPrintMedia((printing) => {
      this.#printing = printing
      this.requestUpdate()
      this.performUpdate()
    })
  }

  override disconnectedCallback(): void {
    this.#offPrint?.()
    this.#offPrint = null
    super.disconnectedCallback()
  }

  private isOpen(node: TreeNode): boolean {
    return this.open.has(node.id) || (this.#printing && node.children !== undefined)
  }

  private tabStop(rows: VisibleRow[]): string | null {
    const visible = (id: string | null | undefined): boolean =>
      Boolean(id) && rows.some((row) => row.node.id === id)
    if (visible(this.focusId)) return this.focusId
    if (visible(this.selectedId)) return this.selectedId!
    return rows[0]?.node.id ?? null
  }

  private toggle(node: TreeNode, open: boolean): void {
    if (!isBranch(node) || this.open.has(node.id) === open) return
    const next = new Set(this.open)
    if (open) next.add(node.id)
    else next.delete(node.id)
    this.open = next
    this.emit('lintje-node-toggle', { id: node.id, open })
  }

  private choose(node: TreeNode): void {
    this.selectedId = node.id
    this.emitLocal('lintje-change', { value: node.id })
    if (this.name) this.emit('lintje-values-change', { [this.name]: node.id })
  }

  private async moveFocus(id: string): Promise<void> {
    this.focusId = id
    await this.updateComplete
    const item = [...this.renderRoot.querySelectorAll<HTMLElement>('[role="treeitem"]')].find(
      (element) => element.dataset.id === id,
    )
    item?.focus()
  }

  private onKeydown(event: KeyboardEvent): void {
    const rows = this.rows
    if (!rows.length) return
    const at = Math.max(
      0,
      rows.findIndex((row) => row.node.id === this.tabStop(rows)),
    )
    const row = rows[at]!
    const node = row.node
    const open = this.open.has(node.id)
    let target: number | null = null
    switch (event.key) {
      case 'ArrowDown':
        target = Math.min(rows.length - 1, at + 1)
        break
      case 'ArrowUp':
        target = Math.max(0, at - 1)
        break
      case 'Home':
        target = 0
        break
      case 'End':
        target = rows.length - 1
        break
      case 'ArrowRight':
        if (!isBranch(node)) break
        if (!open) this.toggle(node, true)
        else if (node.children?.length) target = at + 1
        break
      case 'ArrowLeft':
        if (isBranch(node) && open) this.toggle(node, false)
        else if (row.parentId) target = rows.findIndex((r) => r.node.id === row.parentId)
        break
      case 'Enter':
      case ' ':
        this.choose(node)
        break
      default:
        if (event.key.length === 1 && /\S/.test(event.key) && !event.ctrlKey && !event.metaKey) {
          const index = typeAhead(rows, at, event.key)
          if (index >= 0) target = index
          break
        }
        return
    }
    event.preventDefault()
    if (target !== null && target >= 0) void this.moveFocus(rows[target]!.node.id)
  }

  private arrow(node: TreeNode): TemplateResult {
    if (!isBranch(node)) return html`<span class="lintje-tree__arrow" aria-hidden="true"></span>`
    if (node.loading) {
      return html`<span class="lintje-tree__arrow" aria-hidden="true"
        ><lintje-spinner></lintje-spinner
      ></span>`
    }
    const open = this.isOpen(node)
    return html`<span
      class="lintje-tree__arrow lintje-tree__arrow--toggle"
      aria-hidden="true"
      @click=${(event: Event) => {
        event.stopPropagation()
        this.toggle(node, !open)
      }}
      >${renderIcon(open ? 'functioneel-delta-omlaag' : 'functioneel-delta-rechts', {
        size: 16,
      })}</span
    >`
  }

  private status({ label, tone = 'attention' }: TreeNodeStatus): TemplateResult {
    // A tone without a glyph of its own, from a host without types, falls back to the dot.
    const glyph = tone === 'attention' ? undefined : TONE_ICON[tone]
    const kind = glyph ? tone : 'attention'
    return html`<span class="lintje-tree__status lintje-tree__status--${kind}" title=${label}
      >${glyph ? renderIcon(glyph, { size: 16 }) : html`<span class="changed-dot"></span>`}<span
        class="visually-hidden"
        >${label}</span
      ></span
    >`
  }

  private item(node: TreeNode, level: number, tabStop: string | null): TemplateResult {
    const branch = isBranch(node)
    const open = branch && this.isOpen(node)
    const selected = node.id === this.selectedId
    const count = node.count ?? node.children?.length
    return html`<li
      class="lintje-tree__item"
      role="treeitem"
      data-id=${node.id}
      tabindex=${node.id === tabStop ? '0' : '-1'}
      aria-level=${level}
      aria-selected=${selected ? 'true' : 'false'}
      aria-expanded=${branch ? String(open) : nothing}
      aria-busy=${node.loading ? 'true' : nothing}
      @focus=${(event: FocusEvent) => {
        if (event.target === event.currentTarget) this.focusId = node.id
      }}
    >
      <div
        class=${classMap({ 'lintje-tree__row': true, 'is-selected': selected })}
        ${styleProps({ '--lintje-tree-depth': level - 1 })}
        @click=${() => {
          this.choose(node)
          void this.moveFocus(node.id)
        }}
      >
        ${this.arrow(node)}
        ${
          node.icon
            ? html`<span
                class="lintje-tree__icon"
                aria-hidden="true"
                ${styleProps({ '--lintje-tree-icon-color': treeIconColor(node.iconColor) })}
                >${renderIcon(node.icon, { size: 20 })}</span
              >`
            : nothing
        }
        <span class="lintje-tree__label bold-room" data-text=${node.label} @pointerenter=${titleWhenCut}
          >${node.label}</span
        >
        ${
          branch && !open && count
            ? html`<span class="lintje-tree__count">· ${count}</span>`
            : nothing
        }
        ${node.status ? this.status(node.status) : nothing}
      </div>
      ${
        open && node.children?.length
          ? html`<ul class="lintje-tree__group" role="group">
              ${node.children.map((child) => this.item(child, level + 1, tabStop))}
            </ul>`
          : nothing
      }
    </li>`
  }

  protected override render(): TemplateResult {
    // Without nodes a line, not an empty tree: a tree without items is a hole to a reader.
    if (!this.nodes.length)
      return html`<lintje-empty-state compact text=${this.emptyText}></lintje-empty-state>`
    const tabStop = this.tabStop(this.rows)
    return html`<ul
      class="lintje-tree"
      role="tree"
      aria-label=${this.label || 'Boomstructuur'}
      @keydown=${this.onKeydown}
    >
      ${this.nodes.map((node) => this.item(node, 1, tabStop))}
    </ul>`
  }
}

define('lintje-tree-view', LintjeTreeView)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-tree-view': LintjeTreeView
  }
}
