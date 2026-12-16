// Fictional nightly links of a data platform and what they did over two weeks. Every name and
// number is made up.

// The example's own today: the nights before it stay the same from visit to visit.
export const TODAY = '2026-10-07'
export const NIGHTS = 14

/** An ISO day moved by a number of days. */
export function shift(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const FIRST_NIGHT = shift(TODAY, -(NIGHTS - 1))

// Per source system its links: id, name, the records an ordinary night writes, and what it waits for.
const SYSTEMS = [
  ['Organisatieregister', [['org-eenheden', 'Organisatie-eenheden', 1240], ['org-functies', 'Functies', 860], ['org-locaties', 'Locaties per eenheid', 420]]],
  ['HR-systeem', [['hr-medewerkers', 'Medewerkers', 18400], ['hr-contracten', 'Contracten', 21300], ['hr-verlof', 'Verlof', 9100], ['hr-verzuim', 'Verzuimmeldingen', 2600]]],
  ['Financieel systeem', [['fin-inkoop', 'Inkooporders', 5200], ['fin-facturen', 'Facturen', 7400], ['fin-budget', 'Budgetten', 310]]],
  ['Vastgoedsysteem', [['vg-gebouwen', 'Gebouwen', 3815], ['vg-ruimtes', 'Ruimtes', 12900]]],
  ['Zaaksysteem', [['zs-zaken', 'Zaken', 6400], ['zs-documenten', 'Documenten', 31000], ['zs-besluiten', 'Besluiten', 1900], ['zs-termijnen', 'Termijnen', 2200]]],
  ['Dataplatform', [['dp-pseudo', 'Personeel pseudonimiseren', 18400, ['hr-medewerkers']], ['dp-verzuim', 'Verzuim berekenen', 9600, ['dp-pseudo', 'hr-verzuim']], ['dp-bezetting', 'Bezetting verversen', 640, ['dp-pseudo', 'org-eenheden']], ['dp-vergunningen', 'Dashboard Vergunningen verversen', 2100, ['zs-zaken', 'zs-besluiten']], ['dp-toezicht', 'Dashboard Toezicht verversen', 1500, ['fin-facturen', 'zs-zaken']], ['dp-zoekindex', 'Zoekindex bijwerken', 44000, ['zs-documenten']], ['dp-archief', 'Archief wegschrijven', 90000, ['zs-documenten', 'zs-besluiten']]]],
]

const pad = (n) => String(n).padStart(2, '0')

export const LINKS = SYSTEMS.flatMap(([system, links], s) =>
  links.map(([id, name, normal, after = []], i) => {
    const minutes = 60 + s * 25 + i * 6
    return { id, name, system, normal, after, start: `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}` }
  }),
)

export const linkOf = (id) => LINKS.find((link) => link.id === id)

// What went differently on a night; the rest ran as usual, and a link after a failed one is skipped.
// `records` for a deviant night, `late` the start of a late one, `progress` of one still busy.
const INCIDENTS = {
  '2026-09-25': { 'vg-ruimtes': { state: 'deviant', records: 8200 } },
  '2026-09-28': { 'hr-contracten': { state: 'error', reason: 'Inloggen bij HR-systeem geweigerd: certificaat verlopen' } },
  '2026-09-29': { 'hr-contracten': { state: 'error', reason: 'Inloggen bij HR-systeem geweigerd: certificaat verlopen' } },
  '2026-10-01': { 'dp-zoekindex': { state: 'late', late: '04:05' } },
  '2026-10-03': { 'fin-facturen': { state: 'error', reason: 'Timeout na 30 s bij lezen uit Financieel systeem' } },
  '2026-10-05': { 'zs-documenten': { state: 'deviant', records: 44800 } },
  '2026-10-07': {
    'fin-facturen': { state: 'error', reason: 'Timeout na 30 s bij lezen uit Financieel systeem' },
    'hr-contracten': { state: 'deviant', records: 15100 },
    'zs-documenten': { state: 'deviant', records: 47200 },
    'dp-vergunningen': { state: 'late', late: '03:52' },
    'dp-archief': { state: 'busy', progress: 62 },
  },
}

/**
 * What one link did on one night. `records` is `null` when it wrote nothing; `reason` says in a
 * line why a run needs attention, and `blockedBy` is the link a skipped run waited for.
 */
export function runOf(link, night) {
  const incident = INCIDENTS[night]?.[link.id]
  const day = Number(night.slice(8))
  const records = Math.round(link.normal * (1 + (((link.normal + day * 37) % 17) - 8) / 1000))
  const duration = 30 + ((link.normal * 7 + day * 13) % 400)
  const base = { link, night, start: link.start, duration, records, state: 'done' }
  if (incident?.state === 'error') return { ...base, state: 'error', records: null, duration: 31, reason: incident.reason }
  const blocked = link.after.map(linkOf).find((other) => ['error', 'skipped'].includes(runOf(other, night).state))
  if (blocked) return { ...base, state: 'skipped', records: null, duration: null, blockedBy: blocked, reason: `Overgeslagen: ${blocked.name} is niet geslaagd` }
  if (incident?.state === 'busy') return { ...base, state: 'busy', records: null, duration: null, progress: incident.progress, reason: `Bezig: ${incident.progress}% verwerkt` }
  if (incident?.state === 'late') return { ...base, start: incident.late, reason: `Gestart om ${incident.late}, gewoonlijk ${link.start}`, state: 'late' }
  if (incident?.state === 'deviant') {
    const change = Math.round((incident.records / link.normal - 1) * 100)
    return { ...base, state: 'deviant', records: incident.records, reason: `${Math.abs(change)}% ${change < 0 ? 'minder' : 'meer'} records dan gewoonlijk` }
  }
  return base
}

// A state as the list and the detail say it: its word and its badge's tone.
export const STATE = {
  done: { label: 'Geslaagd', tone: 'success' },
  deviant: { label: 'Afwijkend', tone: 'warning' },
  late: { label: 'Te laat', tone: 'warning' },
  error: { label: 'Mislukt', tone: 'error' },
  skipped: { label: 'Overgeslagen', tone: 'subtle' },
  busy: { label: 'Bezig', tone: 'busy' },
}

/** The lines one run wrote, oldest first. */
export function logOf(run) {
  const { link, night } = run
  const [h, m] = run.start.split(':').map(Number)
  let ms = (h * 3600 + m * 60) * 1000
  const lines = []
  const say = (level, message, details) => {
    ms += 400 + ((lines.length * 977 + Number(night.slice(8)) * 31) % 2600)
    const time = `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${String(ms % 1000).padStart(3, '0')}`
    lines.push({ id: `${link.id}-${lines.length}`, at: `${night}T${time}`, time, level, message, ...(details ? { details } : {}) })
  }
  const number = (n) => n.toLocaleString('nl-NL')
  say('info', `Start: ${link.system} naar het dataplatform, ${link.name.toLowerCase()}`)
  if (run.state === 'skipped') {
    // As it was that night: the reason beside the log moves on when the other link runs again.
    say('warning', `Overgeslagen: ${run.blockedBy.name} is niet geslaagd`)
    return lines
  }
  say('debug', `Verbinding met ${link.system} geopend (pool 2 van 4)`)
  const batches = run.state === 'error' ? 2 : run.state === 'busy' ? Math.round(run.progress / 12.5) : 8
  for (let batch = 1; batch <= batches; batch++) {
    say('info', `Batch ${batch} van 8 gelezen`)
    if (batch === 3) say('debug', `Schema 2.4 toegepast op batch ${batch}`)
  }
  if (run.state === 'error') {
    say('error', `${run.reason} (poging 3 van 3)`, JSON.stringify({ bron: link.system, koppeling: link.id, poging: 3 }, null, 2))
    say('error', 'Afgebroken; niets geschreven, de gegevens van de vorige nacht blijven staan')
    return lines
  }
  if (run.state === 'busy') return lines
  if (run.state === 'deviant') say('warning', `${number(run.records)} records gelezen; gewoonlijk ${number(link.normal)}`)
  say('info', `Klaar: ${number(run.records)} records geschreven`)
  return lines
}
