/**
 * `<lintje-card>` — one item of a collection: a product, a dataset, a recording, an app.
 *
 * Flat; in a grid it is drawn by `lintje-card-list`. A card is either a link or carries actions,
 * never both: with an `href` and no actions the whole card is clickable and takes the corner and
 * the edge of a secondary button; any other card is square. Icon actions stand beside the title,
 * also on a card that is a link; one with `pressed` is a switch, and the host sets the new
 * `pressed` after the event. The card knows no domain: "toegang" or "eigenaar" are the host's words.
 *
 * Events: `lintje-navigate` `{ href }` (a plain click on the title, the card or an action with an
 * `href`), `lintje-card-action` `{ id, value, pressed? }` (an action without `href`; `pressed`
 * from an icon action that is a switch).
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
import { isPlainClick } from '../../../core/links'
import { MediaController, MOBILE } from '../../../core/media'
import { shadowCss } from '../../../core/styles'
import { renderHeading } from '../../shared/heading'
import { LiveMessage } from '../../shared/live-message'
import type { Tone } from '../../shared/tone'
import { toneMark } from '../shared/tone-mark'
import { iconStyles, renderIcon, renderKindIcon } from '../../../icons/render'
import '../../actions/button/button'
import '../../actions/icon-button/icon-button'
import '../../feedback/skeleton/skeleton'
import '../person/person'
import '../person-group/person-group'
import type { KindIcon, Person } from '../../../types'
import { statusDotStyles } from '../../feedback/status-dot/status-dot'
import cardCss from './card.css?inline'

export type CardStatusTone = Tone

export interface CardStatus {
  /** The word that carries the status: "Je hebt toegang". */
  label: string
  tone?: CardStatusTone
  /** A glyph of the set instead of the tone's own mark: its glyph or its dot. Without a tone the
      word stands alone. */
  icon?: string
}

export interface CardAction {
  label: string
  /** Makes the action a link in the button's shape. */
  href?: string
  /** Sent in `lintje-card-action` by an action without `href`. Give one: without it the Dutch
   * label is sent, and a host should not branch on interface text. */
  value?: string
  /** `secondary` by default; one primary per card at most. A `link` stands at the end of the bar:
   * the way to the item's own page, "Details". */
  variant?: 'primary' | 'secondary' | 'link'
  /** Opens in a new tab, with the external-link mark and a word for a screen reader. */
  external?: boolean
}

export interface CardIconAction {
  /** Sent in `lintje-card-action`. */
  value: string
  /** The accessible name and the tooltip, "Favoriet"; the card adds its title to it. */
  label: string
  /** An icon file name; without a file the label stands as the text. */
  icon: string
  /** Makes it a switch: drawn pressed while `true`. */
  pressed?: boolean
  /** The icon while pressed, so the glyph carries the state too: the filled beside the outlined. */
  iconPressed?: string
}

/** One of `person`, `people` or `value`; with more, `person` wins, then `people`. */
export interface CardFact {
  /** The term: "Behandelaar", "Meelezers"; also the name of a row of people. */
  label: string
  /** Text the host formatted. Missing is a dash, never 0. */
  value?: string | null
  /** One person at 24 px; `null` is "Niet toegewezen". On a card that is a link, never a link. */
  person?: Person | null
  /** A row of people that opens the list of everyone: a control of its own, also on a link. */
  people?: Person[]
}

export interface CardMedia {
  src: string
  /** Empty for a picture that only decorates. */
  alt: string
  /**
   * `image` is a screenshot above the card, cut from its top left corner; `photo` a photo or
   * illustration, cut around its middle; `logo` a square beside the title.
   */
  kind?: 'image' | 'photo' | 'logo'
}

/**
 * `column` the picture above the body, `row` beside it. `vertical` and `horizontal` are
 * deprecated: they work as `column` and `row` until 1.0.0.
 */
export type CardLayout = 'column' | 'row' | 'vertical' | 'horizontal'

/** Whether a card stands in a row, under the deprecated name too. */
export function isRowLayout(layout: CardLayout | undefined): boolean {
  return layout === 'row' || layout === 'horizontal'
}

/**
 * `icon` is the kind of thing the card is, beside the title; with `iconColor` on a square surface
 * in that data colour, named by `iconLabel`. A logo takes its place.
 */
export interface CardData extends KindIcon {
  id: string
  title: string
  /** Makes the title a link; without actions the whole card follows it. */
  href?: string
  /** The muted line above the title, its parts joined by a dot: ["Dashboard", "Dienst Vergunningen"]. */
  meta?: string[]
  description?: string
  /** A few facts as a small table under the text: "Verversing", "Bron". Left out in compact. */
  facts?: CardFact[]
  media?: CardMedia
  status?: CardStatus
  /** At most two are drawn. */
  actions?: CardAction[]
  /** Icon buttons beside the title; at most two are drawn. */
  iconActions?: CardIconAction[]
}

export class LintjeCard extends LintjeElement {
  static override styles = [iconStyles, statusDotStyles, shadowCss(cardCss)]

  static override properties: PropertyDeclarations = {
    data: { attribute: false },
    layout: { type: String, reflect: true },
    level: { type: Number },
    headingLevel: { type: Number, attribute: 'heading-level' },
    compact: { type: Boolean, reflect: true },
    plain: { type: Boolean, reflect: true },
    loading: { type: Boolean, reflect: true },
  }

  /** The card's title, facts, media and actions (`CardData`). */
  declare data?: CardData
  /**
   * `row`: the picture or logo in a column on the left, for a long list; below 768 px the
   * `column` card. It wants a column of at least `--w-card-wide`, as `lintje-card-list` keeps.
   */
  layout: CardLayout = 'column'
  /** The level of the title, 2 to 4: a card stands under the page's or a section's heading. */
  level: 2 | 3 | 4 = 3
  /** @deprecated The old name of `level` (`heading-level`); it sets that until 1.0.0. */
  declare headingLevel?: 2 | 3 | 4
  /** The muted line, title, status and the first action only: a narrow column or a phone. */
  compact: boolean = false
  /**
   * Without a frame of its own, on a ground that holds several (`lintje-card-list tone="wash"`):
   * a large icon beside the title and the text. The title is the link, not the whole card, and a
   * picture or logo is left out.
   */
  plain: boolean = false
  /** Draws the card's shape in skeletons, at the size the content will take. */
  loading: boolean = false
  // The region is drawn from the first load on, and stays, so the change to "geladen" is heard.
  private hasRegion = false
  private wasBusy = false
  readonly #spoken = new LiveMessage(this)

  private get busy(): boolean {
    return this.loading || !this.data
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Mirrored back so the old name still reads the level a card list hands the card.
    if (
      changed.has('headingLevel') &&
      this.headingLevel != null &&
      this.headingLevel !== this.level
    )
      this.level = this.headingLevel
    else if (changed.has('level')) this.headingLevel = this.level
    const busy = this.busy
    if (busy) this.hasRegion = true
    if (busy === this.wasBusy) return
    this.wasBusy = busy
    this.#spoken.say(busy ? 'Gegevens laden…' : 'Gegevens geladen.')
  }

  readonly #mobile = new MediaController(this, MOBILE)

  /** A phone has no room for a column beside the text: there every card stands upright. */
  private get horizontal(): boolean {
    return isRowLayout(this.layout) && !this.#mobile.matches
  }

  private get actions(): CardAction[] {
    return (this.data?.actions ?? []).slice(0, this.compact ? 1 : 2)
  }

  private get isLink(): boolean {
    return Boolean(this.data?.href) && this.actions.length === 0 && !this.plain
  }

  private onCardClick(event: MouseEvent): void {
    const href = this.data?.href
    if (!href || !this.isLink || !isPlainClick(event)) return
    // A reader who selected text in the card meant to copy it, not to leave.
    if (getSelection()?.toString()) return
    const path = event.composedPath()
    const on = (name: string): boolean =>
      path.some((node) => node instanceof HTMLElement && node.classList.contains(name))
    // An icon action is a control of its own, also on a card that is a link; so is a row of
    // people, with its list.
    if (on('lintje-card__icon-action')) return
    if (
      path.some((node) => node instanceof HTMLElement && node.localName === 'lintje-person-group')
    )
      return
    const onTitle = on('lintje-card__link')
    // On the title the browser follows the href unless the host cancels the event.
    if (onTitle) this.followLink(href, event)
    else {
      event.preventDefault()
      this.followLink(href)
    }
  }

  private onTitleClick(event: MouseEvent): void {
    if (this.isLink || !this.data?.href || !isPlainClick(event)) return
    this.followLink(this.data.href, event)
  }

  private onAction(action: CardAction, event: MouseEvent): void {
    if (!this.data) return
    if (action.href) {
      if (!action.external && isPlainClick(event)) this.followLink(action.href, event)
      return
    }
    this.emit('lintje-card-action', { id: this.data.id, value: action.value ?? action.label })
  }

  private renderIconAction(action: CardIconAction, data: CardData): TemplateResult {
    const toggle = action.pressed !== undefined
    const pressed = action.pressed === true
    const detail = toggle
      ? { id: data.id, value: action.value, pressed: !pressed }
      : { id: data.id, value: action.value }
    return html`<lintje-icon-button
      class="lintje-card__icon-action"
      variant="flat"
      icon=${pressed && action.iconPressed ? action.iconPressed : action.icon}
      label=${`${action.label}: ${data.title}`}
      .pressed=${toggle ? pressed : undefined}
      ?active=${pressed}
      @click=${() => this.emit('lintje-card-action', detail)}
    ></lintje-icon-button>`
  }

  private renderTitle(data: CardData): TemplateResult {
    const content = data.href
      ? html`<a class="lintje-card__link" href=${data.href} @click=${this.onTitleClick}
          >${data.title}</a
        >`
      : html`${data.title}`
    return renderHeading(this.level, 'lintje-card__title', content)
  }

  private renderStatus(status: CardStatus): TemplateResult {
    const tone = status.tone ?? 'neutral'
    return html`<p class="lintje-card__status lintje-card__status--${tone}">
      ${
        status.icon
          ? renderIcon(status.icon, { size: 16 })
          : status.tone
            ? toneMark(status.tone)
            : nothing
      }
      <span>${status.label}</span>
    </p>`
  }

  /** On a card that is a link, a person is no second link: the card opens. */
  private shownPerson(person: Person): Person {
    return this.isLink ? { ...person, href: undefined } : person
  }

  private renderFactValue(fact: CardFact): unknown {
    if (fact.person !== undefined) {
      return html`<lintje-person
        size="small"
        .person=${fact.person && this.shownPerson(fact.person)}
      ></lintje-person>`
    }
    if (fact.people) {
      return html`<lintje-person-group
        size="small"
        label=${fact.label}
        .people=${fact.people.map((person) => this.shownPerson(person))}
      ></lintje-person-group>`
    }
    if (fact.value == null || fact.value === '') {
      return html`<span class="lintje-card__missing"
        ><span aria-hidden="true">—</span><span class="visually-hidden">geen waarde</span></span
      >`
    }
    return fact.value
  }

  private renderFacts(facts: CardFact[]): TemplateResult {
    return html`<dl class="lintje-card__facts">
      ${facts.map(
        (fact) => html`<div
          class=${classMap({
            'lintje-card__fact': true,
            'has-person': fact.person !== undefined || Boolean(fact.people),
          })}
        >
          <dt class="lintje-card__fact-label">${fact.label}</dt>
          <dd class="lintje-card__fact-value">${this.renderFactValue(fact)}</dd>
        </div>`,
      )}
    </dl>`
  }

  private renderAction(action: CardAction, title: string): TemplateResult {
    // The words "Openen" alone say nothing out of context; the title names what opens.
    const label = html`${action.label}<span class="visually-hidden"
        >: ${title}${action.external ? ' (opent in een nieuw tabblad)' : ''}</span
      >`
    return html`<lintje-button
      class=${action.variant === 'link' ? 'lintje-card__action lintje-card__action--link' : 'lintje-card__action'}
      variant=${action.variant ?? 'secondary'}
      href=${action.href ?? nothing}
      target=${action.external ? '_blank' : nothing}
      icon-right=${action.external ? 'functioneel-externe-link' : nothing}
      @click=${(event: MouseEvent) => this.onAction(action, event)}
      >${label}</lintje-button
    >`
  }

  private renderMedia(media: CardMedia): TemplateResult {
    return (media.kind ?? 'image') === 'logo'
      ? html`<img class="lintje-card__logo" src=${media.src} alt=${media.alt} />`
      : html`<img
          class=${classMap({ 'lintje-card__image': true, 'lintje-card__image--photo': media.kind === 'photo' })}
          src=${media.src}
          alt=${media.alt}
          loading="lazy"
        />`
  }

  private renderLoading(): TemplateResult {
    return html`<div class=${classMap({ 'lintje-card': true, 'is-loading': true, 'is-plain': this.plain })}>
      <div class="lintje-card__body">
        <lintje-skeleton width="40%" height="14px"></lintje-skeleton>
        <lintje-skeleton width="70%" height="24px"></lintje-skeleton>
        ${
          this.compact
            ? nothing
            : html`<lintje-skeleton width="100%" height="16px"></lintje-skeleton>
                <lintje-skeleton width="85%" height="16px"></lintje-skeleton>`
        }
      </div>
    </div>`
  }

  protected override render(): TemplateResult {
    return html`${
      this.hasRegion
        ? html`<span class="visually-hidden" role="status">${this.#spoken.text}</span>`
        : nothing
    }${this.renderCard()}`
  }

  private renderCard(): TemplateResult {
    const data = this.data
    if (this.busy || !data) return this.renderLoading()
    const media = this.compact || this.plain ? undefined : data.media
    const logo = media?.kind === 'logo'
    const horizontal = this.horizontal
    // Upright, a logo stands beside the title; across, every picture has the left column.
    const column = media && (horizontal || !logo)
    const meta = (data.meta ?? []).filter((part) => part.trim() !== '').join(' · ')
    const actions = this.actions
    const size = this.compact ? 20 : 24
    const icon =
      data.media?.kind === 'logo' && !this.plain
        ? nothing
        : renderKindIcon(
            data,
            { size: this.plain && !this.compact ? 32 : size, className: 'lintje-card__icon' },
            { size, className: 'lintje-card__mark' },
          )
    return html`<article
      class=${classMap({
        'lintje-card': true,
        'is-link': this.isLink,
        'is-compact': this.compact,
        'is-plain': this.plain,
        'is-horizontal': horizontal,
        'has-logo': logo,
      })}
      @click=${this.onCardClick}
    >
      ${column ? html`<div class="lintje-card__media">${this.renderMedia(media!)}</div>` : nothing}
      ${this.plain ? icon : nothing}
      <div class="lintje-card__main">
        <div class="lintje-card__body">
          <div class="lintje-card__head">
            ${media && logo && !column ? this.renderMedia(media) : this.plain ? nothing : icon}
            <div class="lintje-card__heading">
              ${meta ? html`<p class="lintje-card__meta">${meta}</p>` : nothing}
              ${this.renderTitle(data)}
            </div>
            ${(data.iconActions ?? []).slice(0, 2).map((action) => this.renderIconAction(action, data))}
            ${
              this.isLink
                ? renderIcon('functioneel-delta-rechts', {
                    size: 20,
                    className: 'lintje-card__chevron',
                  })
                : nothing
            }
          </div>
          ${
            data.description && !this.compact
              ? html`<p class="lintje-card__description">${data.description}</p>`
              : nothing
          }
          ${data.facts?.length && !this.compact ? this.renderFacts(data.facts) : nothing}
          ${data.status ? this.renderStatus(data.status) : nothing}
        </div>
        ${
          actions.length
            ? html`<div class="lintje-card__actions">
                ${actions.map((action) => this.renderAction(action, data.title))}
              </div>`
            : nothing
        }
      </div>
    </article>`
  }
}

define('lintje-card', LintjeCard)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-card': LintjeCard
  }
}
