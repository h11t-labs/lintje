/**
 * `<lintje-download-list>` — files to download, a row each between lines: the icon of the kind,
 * the title as the link, and under it what the reader gets: format, pages, size and the host's
 * own line ("Rapport, 12 december 2026"). The download mark stands at the end.
 *
 * One file in a text is a list of one. A file in more versions (an accessible one, another
 * language) carries them as links under its facts. A file to read on a page of its own is a
 * `lintje-list` row or a `lintje-card`, not a download.
 *
 * Events: none; every link is a plain link to the file.
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { fileIcon, formatSize } from '../../shared/files'
import { renderHeading } from '../../shared/heading'
import downloadListCss from './download-list.css?inline'

export interface DownloadVersion {
  /** What sets it apart: "Toegankelijke versie", "English version". */
  label: string
  href: string
  /** "ODT", "PDF". */
  format: string
  /** In bytes. */
  size?: number
}

export interface DownloadItem {
  title: string
  href: string
  /** "PDF", "ODS", "DOCX": it names the file and picks its icon. */
  format: string
  /** In bytes. */
  size?: number
  pages?: number
  /** The host's own line after the facts: the kind and the date ("Rapport, 12 december 2026"). */
  description?: string
  /** The same file in another form, as links under its facts. */
  versions?: DownloadVersion[]
}

const facts = (format: string, size?: number, pages?: number): string[] =>
  [
    format.toUpperCase(),
    pages ? `${pages} ${pages === 1 ? 'pagina' : "pagina's"}` : '',
    size !== undefined ? formatSize(size) : '',
  ].filter(Boolean)

export class LintjeDownloadList extends LintjeElement {
  static override styles = [iconStyles, shadowCss(downloadListCss)]

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    heading: { type: String },
    level: { type: Number },
    label: { type: String },
  }

  /** The files, in reading order; without any, nothing is drawn. */
  items: DownloadItem[] = []
  /** The line above the files ("Publicaties"); it also names the list. */
  declare heading?: string
  /** The level of the heading, 2 to 6. */
  level: 2 | 3 | 4 | 5 | 6 = 3
  /** Names the list for a screen reader when it has no `heading`. */
  declare label?: string

  private renderVersion(version: DownloadVersion): TemplateResult {
    return html`<li>
      <a class="lintje-download-list__version" href=${version.href} download
        ><span class="lintje-download-list__chevron"
          >${renderIcon('functioneel-delta-rechts', { size: 16 })}</span
        ><span>${version.label} (${facts(version.format, version.size).join(', ')})</span></a
      >
    </li>`
  }

  private renderItem(item: DownloadItem, index: number): TemplateResult {
    const line = [...facts(item.format, item.size, item.pages), item.description]
      .filter(Boolean)
      .join(' · ')
    const id = `file-${index}`
    return html`<li class="lintje-download-list__item">
      <span class="lintje-download-list__kind"
        >${renderIcon(fileIcon({ name: `file.${item.format.toLowerCase()}` }), { size: 32 })}</span
      >
      <div class="lintje-download-list__body">
        <a
          class="lintje-download-list__link"
          href=${item.href}
          download
          aria-describedby=${id}
          ><span class="lintje-download-list__title">${item.title}</span
          ><span class="visually-hidden"> (downloaden)</span></a
        >
        <p class="lintje-download-list__facts" id=${id}>${line}</p>
        ${
          item.versions?.length
            ? html`<ul class="lintje-download-list__versions" role="list">
              ${item.versions.map((version) => this.renderVersion(version))}
            </ul>`
            : nothing
        }
      </div>
      <span class="lintje-download-list__mark"
        >${renderIcon('functioneel-downloaden', { size: 24 })}</span
      >
    </li>`
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.items.length) return nothing
    return html`<div class="lintje-download-list">
      ${
        this.heading
          ? renderHeading(this.level, 'lintje-download-list__heading', this.heading, 'heading')
          : nothing
      }
      <ul
        class="lintje-download-list__list"
        role="list"
        aria-labelledby=${this.heading ? 'heading' : nothing}
        aria-label=${!this.heading && this.label ? this.label : nothing}
      >
        ${this.items.map((item, index) => this.renderItem(item, index))}
      </ul>
    </div>`
  }
}

define('lintje-download-list', LintjeDownloadList)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-download-list': LintjeDownloadList
  }
}
