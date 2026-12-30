interface State {
  value: string
  data?: Record<string, unknown>
}

interface Specimen {
  label?: string
  note?: string
  html?: string
  setup?: (stage: HTMLElement) => void
  /** Put on after `setup`, as the style guide's state switch does. */
  state?: State
}

export interface GuideElement {
  tag?: string
  id?: string
  title?: string
  specimens: Specimen[]
  groups?: { items: { value: string; specimens: Specimen[] }[] }
  group?: string
  states?: State[]
  /** The tag a state goes on, for an entry that only draws an element's states. */
  owner?: string
}

const modules = import.meta.glob<{ default: { elements: GuideElement[] } }>(
  '../../../examples/styleguide/specimens/*.js',
)
export function nameOf(item: GuideElement): string {
  const name = item.tag ?? item.id ?? item.title ?? '?'
  return item.group ? `${name} · ${item.group}` : name
}

// The guide shows one kind at a time. Auditing every chart on one page times out in WebKit.
const expand = (item: GuideElement): GuideElement[] => [
  ...(item.groups?.items.map(({ value, specimens }) => ({ ...item, group: value, specimens })) ??
    []),
  ...(!item.groups || item.specimens.length ? [item] : []),
  ...(item.states ?? [])
    .filter((state) => state.data && item.groups)
    .map((state) => ({
      ...item,
      id: `${nameOf(item)} · ${state.value}`,
      tag: undefined,
      specimens: item.groups!.items.flatMap((group) =>
        group.specimens.slice(0, 1).map((specimen) => ({ ...specimen, state })),
      ),
      owner: item.tag,
    })),
]
const GUIDE = (await Promise.all(Object.values(modules).map((load) => load()))).flatMap(
  (module) => module.default.elements,
)

export const ELEMENTS = GUIDE.flatMap(expand)

/** The elements that lost something or widened the page at 320 px, by their style guide's specimens. */
export const REFLOWING = [
  'lintje-attachment',
  'lintje-breadcrumbs',
  'lintje-chart',
  'lintje-chat-questions',
  'lintje-data-table',
  'lintje-dialog',
  'lintje-document-viewer',
  'lintje-filter-bar',
  'lintje-find',
  'lintje-hero',
  'lintje-modal',
  'lintje-page-header',
  'lintje-pagination',
  'lintje-photo-wall',
  'lintje-prose',
  'lintje-segmented',
  'lintje-shell',
  'lintje-tabs',
]

export const NARROW_GUIDE = GUIDE.filter((item) => item.tag && REFLOWING.includes(item.tag))
