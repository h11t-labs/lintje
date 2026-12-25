// @ts-check

const hours = {
  caption: 'Openingstijden per loket',
  rowKey: 'id',
  columns: [
    { key: 'name', header: 'Loket' },
    { key: 'opens', header: 'Open vanaf' },
  ],
  rows: [
    { id: 'west', name: 'West', opens: '09.00 uur' },
    { id: 'oost', name: 'Oost', opens: '08.30 uur' },
  ],
}

/** @param {HTMLElement} stage */
export function basicTable(stage) {
  const table = stage.querySelector('lintje-data-table')
  if (!table) throw new Error('Missing lintje-data-table')
  table.data = hours
}

/** @param {HTMLElement} stage */
export function selectableTable(stage) {
  const table = stage.querySelector('lintje-data-table')
  if (!table) throw new Error('Missing lintje-data-table')
  table.data = { ...hours, selectable: true, checkedIds: [] }
  table.addEventListener('lintje-checked-change', (event) => {
    if (!(event instanceof CustomEvent) || !table.data) return
    table.data = { ...table.data, checkedIds: event.detail.ids }
  })
}

/** @param {HTMLElement} stage */
export function basicCard(stage) {
  const card = stage.querySelector('lintje-card')
  if (!card) throw new Error('Missing lintje-card')
  card.data = {
    id: 'west',
    title: 'Loket West',
    description: 'Op werkdagen open vanaf 09.00 uur.',
  }
}

/** @param {HTMLElement} stage */
export function basicGraph(stage) {
  const graph = stage.querySelector('lintje-graph')
  if (!graph) throw new Error('Missing lintje-graph')
  graph.data = {
    description: 'Ada werkt samen met Sam.',
    types: [{ key: 'person', label: 'Persoon', icon: 'personen-genderneutraal' }],
    nodes: [
      { id: 'ada', type: 'person', label: 'Ada' },
      { id: 'sam', type: 'person', label: 'Sam' },
    ],
    edges: [{ from: 'ada', to: 'sam', label: 'werkt samen met' }],
  }
  return graph
}

/** @param {HTMLElement} stage */
export function basicChat(stage) {
  const chat = stage.querySelector('lintje-chat')
  if (!chat) throw new Error('Missing lintje-chat')
  chat.data = {
    turns: [{
      id: '1',
      message: { text: 'Hoe laat gaat loket West open?' },
      answer: { text: 'Op werkdagen om 09.00 uur.' },
    }],
  }
  chat.addEventListener('lintje-message-send', (event) => {
    if (!(event instanceof CustomEvent) || !chat.data) return
    const turns = chat.data.turns
    chat.data = {
      turns: [...turns, {
        id: String(turns.length + 1),
        message: { text: event.detail.text },
        answer: { text: 'Dit voorbeeld kent alleen de openingstijden van loket West.' },
      }],
    }
  })
}
