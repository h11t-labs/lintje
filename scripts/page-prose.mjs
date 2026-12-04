// The look of `lintje-prose` for HTML on a page (`dist-elements/prose.css`): the block's own rules
// from `prose.css`, after the reset a shadow root gets from `base.css` (`prose-page.css`).

// Above this line `prose.css` holds the element's `:host` rules, which a page has no use for.
const SEPARATOR = /^\/\* --- \*\/$/m

// The block is a class on the page's own HTML, or the tag itself around HTML in its slot. `:is()`
// keeps the weight of the class, so a rule weighs the same either way.
const BLOCK = /\.lintje-prose(?![\w-])/g
const BLOCK_OR_TAG = ':is(.lintje-prose, lintje-prose)'

/**
 * @param {string} proseCss the source of `prose.css`
 * @param {string} resetCss the source of `prose-page.css`
 * @returns {string}
 */
export function pageProse(proseCss, resetCss) {
  const parts = proseCss.split(SEPARATOR)
  if (parts.length !== 2) throw new Error('prose.css needs exactly one /* --- */ line')
  const header =
    '/* Lintje: the look of lintje-prose for HTML on the page. Put class="lintje-prose" on the\n' +
    '   block, or write the HTML inside <lintje-prose>, and load this file after tokens.css. */'
  const rules = `${resetCss.trim()}\n\n${parts[1].trim()}\n`
  return `${header}\n${rules.replace(BLOCK, BLOCK_OR_TAG)}`
}
