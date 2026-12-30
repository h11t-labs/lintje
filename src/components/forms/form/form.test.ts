/**
 * The form: it hears its fields by name (also through a section), keeps the draft, asks for one
 * submit, and puts the host's errors under their fields and in its summary.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import './form'
import '../form-section/form-section'
import '../../inputs/text-input/text-input'
import '../../inputs/textarea/textarea'
import '../../inputs/checkbox/checkbox'
import '../../inputs/toggle/toggle'
import '../../inputs/multiselect/multiselect'
import '../../inputs/date-input/date-input'
import '../../inputs/date-range/date-range'
import '../../inputs/range/range'
import '../../inputs/file-upload/file-upload'
import '../repeater/repeater'
import { DRAFT_PREFIX, readDraft, type FormValues, type LintjeForm } from './form'
import type { LintjeErrorSummary } from '../error-summary/error-summary'
import type { LintjeFormActions } from '../form-actions/form-actions'
import type { LintjeRepeater, LintjeRepeaterRow } from '../repeater/repeater'
import type { LintjeButton } from '../../actions/button/button'
import type { LintjeTextInput } from '../../inputs/text-input/text-input'

/** What a field does when it commits: the non-composed `lintje-change` with its value. */
function announce(control: Element, value: unknown): void {
  control.dispatchEvent(new CustomEvent('lintje-change', { detail: { value }, bubbles: true }))
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

async function mount(attributes: Record<string, string> = {}): Promise<LintjeForm> {
  const form = document.createElement('lintje-form')
  for (const [name, value] of Object.entries(attributes)) form.setAttribute(name, value)
  form.innerHTML = `
    <lintje-form-section heading="Wat en waar">
      <lintje-text-input name="titel" label="Titel"></lintje-text-input>
      <lintje-text-input name="plaats" label="Plaats"></lintje-text-input>
    </lintje-form-section>
    <lintje-form-actions>
      <lintje-button variant="tertiary">Annuleren</lintje-button>
      <lintje-button variant="primary" type="submit">Opslaan</lintje-button>
    </lintje-form-actions>`
  form.values = { titel: 'Onbeheerde tas', plaats: 'Vergaderzaal 2' }
  document.body.append(form)
  await form.updateComplete
  return form
}

const field = (form: LintjeForm, name: string): LintjeTextInput =>
  form.querySelector<LintjeTextInput>(`[name="${name}"]`)!

const control = (input: LintjeTextInput): HTMLInputElement =>
  input.shadowRoot!.querySelector('input')!

/** What a reader does: type into the field and leave it. */
async function type(form: LintjeForm, name: string, value: string): Promise<void> {
  const input = control(field(form, name))
  input.value = value
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await form.updateComplete
}

function listen<T>(form: LintjeForm, name: string): T[] {
  const details: T[] = []
  form.addEventListener(name, (event) => details.push((event as CustomEvent<T>).detail))
  return details
}

describe('lintje-form', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => document.body.replaceChildren())

  it('writes the saved values into its fields', async () => {
    const form = await mount()
    expect(field(form, 'titel').value).toBe('Onbeheerde tas')
  })

  it('hears a field through a section, and keeps its filter event from the host', async () => {
    const form = await mount()
    let leaked = 0
    document.addEventListener('lintje-values-change', () => leaked++)
    await type(form, 'titel', 'Gevonden fiets')
    expect(form.collect()).toEqual({ titel: 'Gevonden fiets', plaats: 'Vergaderzaal 2' })
    expect(leaked).toBe(0)
  })

  it('is dirty while the draft differs, and says so once per change of mind', async () => {
    const form = await mount()
    const flips = listen<{ dirty: boolean }>(form, 'lintje-dirty-change')
    await type(form, 'titel', 'Gevonden fiets')
    await type(form, 'titel', 'Gevonden fiets, rood')
    expect(form.dirty).toBe(true)
    expect(form.hasAttribute('dirty')).toBe(true)
    expect(form.querySelector<LintjeFormActions>('lintje-form-actions')!.state).toBe('dirty')
    await type(form, 'titel', 'Onbeheerde tas')
    expect(form.dirty).toBe(false)
    expect(flips).toEqual([{ dirty: true }, { dirty: false }])
  })

  it('with hide-status hands it to its action bar: dirty, but no status line', async () => {
    const form = await mount({ 'hide-status': '' })
    await type(form, 'titel', 'Gevonden fiets')
    await form.updateComplete
    const actions = form.querySelector<LintjeFormActions>('lintje-form-actions')!
    await actions.updateComplete
    expect(actions.state).toBe('dirty')
    expect(actions.hideStatus).toBe(true)
    expect(actions.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim()).toBe('')
    form.hideStatus = false
    await form.updateComplete
    expect(actions.hideStatus).toBe(false)
  })

  it('leaves the hideStatus a host set on an action bar', async () => {
    const form = await mount()
    const actions = form.querySelector<LintjeFormActions>('lintje-form-actions')!
    actions.hideStatus = true
    await type(form, 'titel', 'Gevonden fiets')
    await form.updateComplete
    expect(actions.hideStatus).toBe(true)
  })

  it('submits once, with the values, from the submit button and from Enter', async () => {
    const form = await mount()
    const submits = listen<{ values: FormValues }>(form, 'lintje-submit')
    form.querySelector<HTMLElement>('lintje-button[type="submit"]')!.click()
    expect(submits).toHaveLength(1)

    // Enter commits the field before the values are read.
    const input = control(field(form, 'plaats'))
    input.value = 'Ontvangsthal 1'
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    )
    expect(submits).toHaveLength(2)
    expect(submits[1].values.plaats).toBe('Ontvangsthal 1')

    form.busy = true
    await form.updateComplete
    form.submit()
    expect(submits).toHaveLength(2)
  })

  it('is the one submit: the fields and the button reach no form of their own', async () => {
    const form = await mount()
    const submits = listen(form, 'lintje-submit')
    form.querySelector<HTMLElement>('lintje-button[type="submit"]')!.click()
    const input = control(field(form, 'plaats'))
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    )
    // The field's and the button's own paths wait a task: still one submit each.
    await tick()
    expect(submits).toHaveLength(2)
  })

  describe("inside a host's own <form>", () => {
    const prototype = HTMLElement.prototype as unknown as { attachInternals?: () => unknown }
    const original = prototype.attachInternals
    let host: HTMLFormElement
    let hostSubmits = 0

    beforeEach(() => {
      hostSubmits = 0
      host = document.createElement('form')
      host.requestSubmit = () => {
        hostSubmits++
      }
      // happy-dom has no `ElementInternals`: a stand-in whose form is the host's.
      prototype.attachInternals = () => ({
        form: host,
        setFormValue: () => {},
        setValidity: () => {},
      })
    })

    afterEach(() => {
      prototype.attachInternals = original
    })

    it('submits once on Enter and on the submit button, and leaves the host form alone', async () => {
      document.body.append(host)
      const form = document.createElement('lintje-form')
      form.innerHTML = `
        <lintje-text-input name="titel" label="Titel"></lintje-text-input>
        <lintje-form-actions>
          <lintje-button variant="primary" type="submit">Opslaan</lintje-button>
        </lintje-form-actions>`
      host.append(form)
      await form.updateComplete
      const submits = listen(form, 'lintje-submit')

      const input = control(field(form, 'titel'))
      input.value = 'Gevonden fiets'
      input.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      )
      form.querySelector<HTMLElement>('lintje-button[type="submit"]')!.click()
      await tick()

      expect(submits).toHaveLength(2)
      expect(hostSubmits).toBe(0)
    })

    it('submits once on Enter in a date field too, and leaves the host form alone', async () => {
      document.body.append(host)
      const form = document.createElement('lintje-form')
      form.innerHTML = '<lintje-date-input name="datum" label="Datum"></lintje-date-input>'
      host.append(form)
      await form.updateComplete
      const submits = listen<{ values: FormValues }>(form, 'lintje-submit')
      const date = form.querySelector('lintje-date-input')!
      await date.updateComplete
      const input = date.shadowRoot!.querySelector('input')!
      input.value = '03-10-2026'
      input.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      )
      await tick()
      expect(submits).toHaveLength(1)
      expect(submits[0].values.datum).toBe('2026-10-03')
      expect(hostSubmits).toBe(0)

      // A day the field refuses keeps the key: the form does not submit the old value.
      input.value = '31-02-2026'
      input.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      )
      await tick()
      expect(submits).toHaveLength(1)
    })
  })

  it('while busy turns off the fields in a repeater, and gives them back on after', async () => {
    const form = document.createElement('lintje-form')
    form.innerHTML = `<lintje-repeater heading="Betrokkenen"><lintje-repeater-row
      ><lintje-text-input name="naam" label="Naam"></lintje-text-input></lintje-repeater-row
    ></lintje-repeater>`
    document.body.append(form)
    await form.updateComplete
    const repeater = form.querySelector('lintje-repeater')!
    const naam = form.querySelector('lintje-text-input')!
    await repeater.updateComplete
    form.busy = true
    await form.updateComplete
    await repeater.updateComplete
    expect(naam.disabled).toBe(true)
    form.busy = false
    await form.updateComplete
    await repeater.updateComplete
    expect(repeater.disabled).toBe(false)
    expect(naam.disabled).toBe(false)
  })

  it('while busy holds a read-only field disabled too, and hands back both', async () => {
    const form = await mount()
    const titel = field(form, 'titel')
    titel.readonly = true
    form.busy = true
    await form.updateComplete
    expect(titel.disabled).toBe(true)
    form.busy = false
    await form.updateComplete
    expect(titel.disabled).toBe(false)
    expect(titel.readonly).toBe(true)
  })

  it('while busy disables its fields and tells its action bar, and hands back after', async () => {
    const form = await mount()
    form.busy = true
    await form.updateComplete
    expect(form.shadowRoot!.querySelector('form')!.getAttribute('aria-busy')).toBe('true')
    expect(field(form, 'titel').disabled).toBe(true)
    expect(form.querySelector<LintjeFormActions>('lintje-form-actions')!.state).toBe('busy')
    form.busy = false
    await form.updateComplete
    expect(field(form, 'titel').disabled).toBe(false)
  })

  it('puts the errors on their fields and in the summary, which takes the focus', async () => {
    const form = await mount()
    const invalid = listen(form, 'lintje-invalid')
    form.submit()
    form.errors = {
      fields: { titel: 'Er is vandaag al een melding met deze titel' },
      form: 'De bijlage kon niet worden opgeslagen.',
    }
    await form.updateComplete
    const summary = form.shadowRoot!.querySelector<LintjeErrorSummary>('lintje-error-summary')!
    await summary.updateComplete
    await new Promise((resolve) => setTimeout(resolve))

    expect(field(form, 'titel').error).toBe('Er is vandaag al een melding met deze titel')
    expect(field(form, 'plaats').error).toBeUndefined()
    expect(summary.hidden).toBe(false)
    expect(summary.items).toEqual([
      { field: 'titel', label: 'Titel', message: 'Er is vandaag al een melding met deze titel' },
    ])
    expect(summary.message).toBe('De bijlage kon niet worden opgeslagen.')
    expect(invalid).toHaveLength(1)
    expect(summary.shadowRoot!.activeElement).toBe(
      summary.shadowRoot!.querySelector('.lintje-error-summary'),
    )

    // A field that changes loses its error, and no second alarm goes off.
    await type(form, 'titel', 'Gevonden fiets')
    expect(field(form, 'titel').error).toBeUndefined()
    expect(summary.items).toEqual([])
    expect(invalid).toHaveLength(1)
  })

  it('with one field error shows no summary and puts the focus on that field', async () => {
    const form = await mount()
    form.submit()
    form.errors = { fields: { plaats: 'Kies een plaats in Nederland' } }
    await form.updateComplete
    const summary = form.shadowRoot!.querySelector<LintjeErrorSummary>('lintje-error-summary')!
    await summary.updateComplete
    await new Promise((resolve) => setTimeout(resolve))
    expect(field(form, 'plaats').error).toBe('Kies een plaats in Nederland')
    expect(summary.hidden).toBe(true)
    expect(field(form, 'plaats').shadowRoot!.activeElement).toBe(control(field(form, 'plaats')))

    form.submit()
    form.errors = { fields: { titel: 'Vul een titel in', plaats: 'Kies een plaats in Nederland' } }
    await form.updateComplete
    await summary.updateComplete
    expect(summary.hidden).toBe(false)
  })

  it('keeps the summary for a single error that no field shows', async () => {
    const form = await mount()
    const native = document.createElement('input')
    native.name = 'kenmerk'
    form.append(native)
    const summary = form.shadowRoot!.querySelector<LintjeErrorSummary>('lintje-error-summary')!
    const shown = async (name: string): Promise<boolean> => {
      form.errors = { fields: { [name]: 'Dit klopt niet' } }
      await form.updateComplete
      return !summary.hidden
    }
    expect(await shown('titel')).toBe(false)
    expect(await shown('onbekend')).toBe(true)
    // A native field is marked, but has no line of its own.
    expect(await shown('kenmerk')).toBe(true)
    // A step that is not on screen.
    field(form, 'titel').closest('lintje-form-section')!.toggleAttribute('hidden', true)
    expect(await shown('titel')).toBe(true)
  })

  it('moves no focus for errors a page arrives with', async () => {
    const form = await mount()
    const invalid = listen(form, 'lintje-invalid')
    form.errors = { fields: { titel: 'Titel is verplicht' } }
    await form.updateComplete
    const summary = form.shadowRoot!.querySelector<LintjeErrorSummary>('lintje-error-summary')!
    await summary.updateComplete
    await new Promise((resolve) => setTimeout(resolve))
    expect(field(form, 'titel').error).toBe('Titel is verplicht')
    expect(summary.items).toHaveLength(1)
    expect(invalid).toHaveLength(1)
    expect(summary.shadowRoot!.activeElement).toBeNull()
  })

  it('leaves Enter to a field that used it', async () => {
    const form = await mount()
    const submits = listen(form, 'lintje-submit')
    const input = control(field(form, 'titel'))
    input.addEventListener('keydown', (event) => event.preventDefault())
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    )
    expect(submits).toHaveLength(0)
  })

  it('a save before the first render keeps the values it was given', async () => {
    const form = document.createElement('lintje-form')
    form.innerHTML = '<lintje-text-input name="titel" label="Titel"></lintje-text-input>'
    document.body.append(form)
    form.values = { titel: 'Onbeheerde tas, ontvangsthal' }
    form.saved(new Date(2026, 9, 4, 10, 42))
    await form.updateComplete
    expect(form.values.titel).toBe('Onbeheerde tas, ontvangsthal')
    expect(field(form, 'titel').value).toBe('Onbeheerde tas, ontvangsthal')
  })

  it('a save before the first render still says when it was saved', async () => {
    const form = document.createElement('lintje-form')
    form.innerHTML = `
      <lintje-text-input name="titel" label="Titel"></lintje-text-input>
      <lintje-form-actions>
        <lintje-button variant="primary" type="submit">Opslaan</lintje-button>
      </lintje-form-actions>`
    form.saved(new Date(2026, 9, 4, 10, 42))
    document.body.append(form)
    await form.updateComplete
    const actions = form.querySelector<LintjeFormActions>('lintje-form-actions')!
    expect(actions.state).toBe('saved')
    await actions.updateComplete
    expect(actions.shadowRoot!.querySelector('[role="status"]')!.textContent).toContain(
      'Opgeslagen om 10:42',
    )
  })

  describe('every kind of field', () => {
    async function mountAll(attributes: Record<string, string> = {}): Promise<LintjeForm> {
      const form = document.createElement('lintje-form')
      for (const [name, value] of Object.entries(attributes)) form.setAttribute(name, value)
      form.innerHTML = `
        <lintje-text-input name="titel" label="Titel"></lintje-text-input>
        <lintje-checkbox name="akkoord" label="Akkoord"></lintje-checkbox>
        <lintje-toggle name="melden" label="Melden"></lintje-toggle>
        <lintje-multiselect name="loket" label="Loket"></lintje-multiselect>
        <lintje-date-range name="periode" label="Periode"></lintje-date-range>
        <lintje-range name="duur" label="Duur"></lintje-range>
        <lintje-file-upload name="bijlagen" label="Bijlagen"></lintje-file-upload>`
      form.querySelector<HTMLElement & { options: unknown }>('lintje-multiselect')!.options = [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
        { value: 'c', label: 'C' },
      ]
      form.querySelector<HTMLElement & { steps: unknown }>('lintje-range')!.steps = [1, 2, 3, 4, 5]
      form.querySelector<HTMLElement & { files: unknown }>('lintje-file-upload')!.files = [
        { id: 'f1', name: 'verklaring.pdf', size: 1000, state: 'done' },
        { id: 'f2', name: 'foto.jpg', size: 2000, state: 'busy', progress: 40 },
      ]
      document.body.append(form)
      await form.updateComplete
      return form
    }

    const at = <T>(form: LintjeForm, name: string): T =>
      form.querySelector(`[name="${name}"]`) as unknown as T

    it('writes each value where its tag holds it', async () => {
      const form = await mountAll()
      form.values = {
        titel: 'Gevonden fiets',
        akkoord: true,
        melden: true,
        loket: ['a', 'b'],
        periode: { from: '01-10-2026', to: '04-10-2026' },
        duur: [1, 3],
      }
      await form.updateComplete
      expect(at<{ value: string }>(form, 'titel').value).toBe('Gevonden fiets')
      expect(at<{ checked: boolean }>(form, 'akkoord').checked).toBe(true)
      expect(at<{ checked: boolean }>(form, 'melden').checked).toBe(true)
      expect(at<{ selected: string[] }>(form, 'loket').selected).toEqual(['a', 'b'])
      expect(at<{ range: unknown }>(form, 'periode').range).toEqual({
        from: '01-10-2026',
        to: '04-10-2026',
      })
      expect(at<{ from: number; to: number }>(form, 'duur')).toMatchObject({ from: 1, to: 3 })
    })

    it('collects what each field announced, and reads the ones that have not spoken', async () => {
      const form = await mountAll()
      expect(form.collect()).toEqual({
        titel: '',
        akkoord: false,
        melden: false,
        loket: [],
        periode: { from: null, to: null },
        duur: [0, 0],
        bijlagen: ['f1'],
      })

      announce(at(form, 'akkoord'), true)
      announce(at(form, 'loket'), ['c'])
      announce(at(form, 'periode'), { from: '02-10-2026', to: '03-10-2026' })
      announce(at(form, 'duur'), [2, 4])
      announce(at(form, 'bijlagen'), ['f1', 'f2'])
      const values = form.collect()
      expect(values).toMatchObject({
        akkoord: true,
        loket: ['c'],
        periode: { from: '02-10-2026', to: '03-10-2026' },
        duur: [2, 4],
        bijlagen: ['f1', 'f2'],
      })
      // In a form the form is the host: a field that waits for its value gets it back.
      expect(at<{ selected: string[] }>(form, 'loket').selected).toEqual(['c'])
      expect(at<{ from: number; to: number }>(form, 'duur')).toMatchObject({ from: 2, to: 4 })
    })

    it('reads a single range without a value as the step its handle shows', async () => {
      const form = await mountAll()
      const range = at<{ single: boolean; updateComplete: Promise<unknown> }>(form, 'duur')
      range.single = true
      await range.updateComplete
      expect(form.collect()).toMatchObject({ duur: 1 })
    })

    it('puts a stored draft back into every field that can take it', async () => {
      localStorage.setItem(
        `${DRAFT_PREFIX}alles`,
        JSON.stringify({
          savedAt: Date.now(),
          values: { akkoord: true, loket: ['b'], duur: [0, 2], bijlagen: ['f9'] },
        }),
      )
      const form = await mountAll({ 'draft-key': 'alles' })
      expect(at<{ checked: boolean }>(form, 'akkoord').checked).toBe(true)
      expect(at<{ selected: string[] }>(form, 'loket').selected).toEqual(['b'])
      expect(at<{ from: number; to: number }>(form, 'duur')).toMatchObject({ from: 0, to: 2 })
      // A draft cannot put files back: the upload keeps the host's rows.
      expect(at<{ files: { id: string }[] }>(form, 'bijlagen').files.map((f) => f.id)).toEqual([
        'f1',
        'f2',
      ])
    })
  })

  it('says an error for a field that is not there, without a link', async () => {
    const form = await mount()
    form.errors = { fields: { titel: 'Titel is verplicht', bijlage: 'De bijlage is te groot' } }
    await form.updateComplete
    const summary = form.shadowRoot!.querySelector<LintjeErrorSummary>('lintje-error-summary')!
    await summary.updateComplete
    expect(summary.items).toEqual([
      { field: 'titel', label: 'Titel', message: 'Titel is verplicht' },
      { message: 'De bijlage is te groot' },
    ])
    const lines = summary.shadowRoot!.querySelectorAll('.lintje-error-summary__item')
    expect(lines).toHaveLength(2)
    expect(lines[1].querySelector('a')).toBeNull()
    expect(lines[1].textContent).toContain('De bijlage is te groot')
  })

  it('marks a native field invalid, since it draws no error of its own', async () => {
    const form = await mount()
    const native = document.createElement('input')
    native.name = 'kenmerk'
    form.append(native)
    await tick()
    form.errors = { fields: { kenmerk: 'Kenmerk is verplicht' } }
    await form.updateComplete
    expect(native.getAttribute('aria-invalid')).toBe('true')
    expect(field(form, 'titel').hasAttribute('aria-invalid')).toBe(false)
    form.errors = { fields: {} }
    await form.updateComplete
    expect(native.hasAttribute('aria-invalid')).toBe(false)
  })

  it('gives a native field its message as a description, and the host its own back', async () => {
    const form = await mount()
    const native = document.createElement('input')
    native.name = 'kenmerk'
    native.setAttribute('aria-description', 'Staat boven aan de brief')
    const select = document.createElement('select')
    select.name = 'soort'
    form.append(native, select)
    await tick()
    form.errors = { fields: { kenmerk: 'Kenmerk is verplicht', soort: 'Kies een soort' } }
    await form.updateComplete
    expect(native.getAttribute('aria-description')).toBe('Kenmerk is verplicht')
    expect(select.getAttribute('aria-invalid')).toBe('true')
    expect(select.getAttribute('aria-description')).toBe('Kies een soort')
    form.errors = { fields: {} }
    await form.updateComplete
    expect(native.getAttribute('aria-description')).toBe('Staat boven aan de brief')
    expect(select.hasAttribute('aria-invalid')).toBe(false)
    expect(select.hasAttribute('aria-description')).toBe(false)
  })

  it('commits a textarea once on Ctrl+Enter, and submits once', async () => {
    const form = document.createElement('lintje-form')
    form.innerHTML = '<lintje-textarea name="omschrijving" label="Omschrijving"></lintje-textarea>'
    document.body.append(form)
    await form.updateComplete
    const textarea = form.querySelector('lintje-textarea')!
    await textarea.updateComplete
    const changes: unknown[] = []
    textarea.addEventListener('lintje-change', (event) =>
      changes.push((event as CustomEvent).detail.value),
    )
    const submits = listen<{ values: FormValues }>(form, 'lintje-submit')
    const area = textarea.shadowRoot!.querySelector('textarea')!
    area.value = 'Rode fiets bij de ingang'
    area.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    )
    expect(changes).toEqual(['Rode fiets bij de ingang'])
    expect(submits).toHaveLength(1)
    expect(submits[0].values.omschrijving).toBe('Rode fiets bij de ingang')
  })

  it('without a draft key, Ctrl+S claims no saved draft', async () => {
    const form = await mount()
    await type(form, 'titel', 'Gevonden fiets')
    const ctrlS = (): void => {
      control(field(form, 'titel')).dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 's',
          ctrlKey: true,
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      )
    }
    ctrlS()
    await form.updateComplete
    expect(form.querySelector<LintjeFormActions>('lintje-form-actions')!.state).toBe('dirty')

    form.setAttribute('draft-key', 'melding')
    await form.updateComplete
    ctrlS()
    await form.updateComplete
    expect(form.querySelector<LintjeFormActions>('lintje-form-actions')!.state).toBe('draft')
  })

  it('a field added while busy is disabled at once, and handed back after', async () => {
    const form = await mount()
    form.busy = true
    await form.updateComplete
    const late = document.createElement('lintje-text-input')
    late.setAttribute('name', 'kenteken')
    form.querySelector('lintje-form-section')!.append(late)
    await tick()
    expect(late.disabled).toBe(true)
    form.busy = false
    await form.updateComplete
    expect(late.disabled).toBe(false)
  })

  it('a field added later gets its value from the draft', async () => {
    localStorage.setItem(
      `${DRAFT_PREFIX}rijen`,
      JSON.stringify({ savedAt: Date.now(), values: { 'rij.2.naam': 'Jansen' } }),
    )
    const form = await mount({ 'draft-key': 'rijen' })
    const row = document.createElement('lintje-text-input')
    row.setAttribute('name', 'rij.2.naam')
    form.querySelector('lintje-form-section')!.append(row)
    await tick()
    expect(row.value).toBe('Jansen')
  })

  it('forgets a field that leaves the form, so it does not come back after a reload', async () => {
    const form = await mount({ 'draft-key': 'rijen' })
    const row = document.createElement('lintje-text-input')
    row.setAttribute('name', 'rij.2.naam')
    form.querySelector('lintje-form-section')!.append(row)
    await tick()
    announce(row, 'Jansen')
    await type(form, 'titel', 'Gevonden fiets')
    expect(JSON.parse(localStorage.getItem(`${DRAFT_PREFIX}rijen`)!).values).toHaveProperty(
      'rij.2.naam',
    )

    row.remove()
    await tick()
    expect(JSON.parse(localStorage.getItem(`${DRAFT_PREFIX}rijen`)!).values).toEqual({
      titel: 'Gevonden fiets',
    })
    expect(form.collect()).not.toHaveProperty('rij.2.naam')

    // A field moved inside the form stays.
    const plaats = field(form, 'plaats')
    form.append(plaats)
    await tick()
    expect(form.collect()).toHaveProperty('plaats', 'Vergaderzaal 2')

    // forget() drops a saved value as well.
    form.forget('plaats')
    expect(form.values).not.toHaveProperty('plaats')
  })

  it('shows the restored draft before any field exists', () => {
    const savedAt = Date.now() - 60_000
    localStorage.setItem(
      `${DRAFT_PREFIX}rijen`,
      JSON.stringify({ savedAt, values: { 'rij.0.naam': 'Jansen' } }),
    )
    const form = document.createElement('lintje-form')
    expect(form.restoredDraft).toBeNull()
    form.setAttribute('draft-key', 'rijen')
    expect(form.restoredDraft).toEqual({ 'rij.0.naam': 'Jansen' })
    expect(form.restoredAt?.getTime()).toBe(savedAt)
  })

  describe('a repeater while busy', () => {
    function row(index: number): LintjeRepeaterRow {
      const element = document.createElement('lintje-repeater-row')
      element.innerHTML = `<lintje-text-input name="betrokkene.${index}.naam" label="Naam"></lintje-text-input>`
      return element
    }

    function repeater(rows: number): LintjeRepeater {
      const element = Object.assign(document.createElement('lintje-repeater'), {
        legend: 'Betrokkenen',
        itemLabel: 'Betrokkene',
      })
      for (let index = 1; index <= rows; index++) element.append(row(index))
      return element
    }

    /** The slot reports its rows after a render; then the repeater and its rows draw again. */
    async function settle(element: LintjeRepeater): Promise<void> {
      await element.updateComplete
      await tick()
      await element.updateComplete
      for (const item of rows(element)) await item.updateComplete
    }

    const rows = (element: LintjeRepeater): LintjeRepeaterRow[] => [
      ...element.querySelectorAll('lintje-repeater-row'),
    ]
    const addButton = (element: LintjeRepeater): LintjeButton =>
      element.shadowRoot!.querySelector('lintje-button')!
    const removeButton = (item: LintjeRepeaterRow): HTMLElement & { disabled: boolean } =>
      item.shadowRoot!.querySelector('lintje-icon-button')!

    async function mountWith(element: LintjeRepeater): Promise<LintjeForm> {
      const form = await mount()
      form.querySelector('lintje-form-section')!.append(element)
      await settle(element)
      return form
    }

    /** Whether the repeater, each row, each remove button and the add button are all `disabled`. */
    function states(element: LintjeRepeater): boolean[] {
      return [
        element.disabled,
        addButton(element).disabled,
        ...rows(element).flatMap((item) => [item.disabled, removeButton(item).disabled]),
      ]
    }

    async function setBusy(
      form: LintjeForm,
      element: LintjeRepeater,
      busy: boolean,
    ): Promise<void> {
      form.busy = busy
      await form.updateComplete
      await settle(element)
    }

    it('disables the repeater, its rows, their remove buttons and the add button, and hands back after', async () => {
      const element = repeater(2)
      const form = await mountWith(element)
      expect(states(element)).toEqual([false, false, false, false, false, false])

      await setBusy(form, element, true)
      expect(states(element)).toEqual([true, true, true, true, true, true])

      await setBusy(form, element, false)
      expect(states(element)).toEqual([false, false, false, false, false, false])
    })

    it('keeps a repeater the host disabled disabled after', async () => {
      const element = Object.assign(repeater(2), { disabled: true })
      const form = await mountWith(element)
      await setBusy(form, element, true)
      await setBusy(form, element, false)
      expect(element.disabled).toBe(true)
      expect(rows(element).map((item) => item.disabled)).toEqual([true, true])
    })

    it('disables a row added while busy at once, and hands it back after', async () => {
      const element = repeater(1)
      const form = await mountWith(element)
      await setBusy(form, element, true)

      const late = row(2)
      element.append(late)
      await settle(element)
      const input = late.querySelector<LintjeTextInput>('lintje-text-input')!
      expect(late.disabled).toBe(true)
      expect(removeButton(late).disabled).toBe(true)
      expect(input.disabled).toBe(true)

      await setBusy(form, element, false)
      expect(late.disabled).toBe(false)
      expect(removeButton(late).disabled).toBe(false)
      expect(input.disabled).toBe(false)
    })

    it('disables a repeater added while busy at once, and hands it back after', async () => {
      const form = await mount()
      form.busy = true
      await form.updateComplete

      const element = repeater(2)
      form.querySelector('lintje-form-section')!.append(element)
      await settle(element)
      expect(states(element)).toEqual([true, true, true, true, true, true])

      await setBusy(form, element, false)
      expect(states(element)).toEqual([false, false, false, false, false, false])
    })

    it('leaves the buttons of the action bar to the bar: the primary busy, the others disabled', async () => {
      const element = repeater(1)
      const form = await mountWith(element)
      const actions = form.querySelector<LintjeFormActions>('lintje-form-actions')!
      const primary = actions.querySelector<LintjeButton>('lintje-button[variant="primary"]')!
      const cancel = actions.querySelector<LintjeButton>('lintje-button[variant="tertiary"]')!

      await setBusy(form, element, true)
      await actions.updateComplete
      expect([primary.busy, primary.disabled]).toEqual([true, false])
      expect([cancel.busy, cancel.disabled]).toEqual([false, true])

      await setBusy(form, element, false)
      await actions.updateComplete
      expect([primary.busy, primary.disabled]).toEqual([false, false])
      expect([cancel.busy, cancel.disabled]).toEqual([false, false])
    })
  })

  describe('the draft', () => {
    it('is kept under its key and put back into a new form', async () => {
      const form = await mount({ 'draft-key': 'melding' })
      await type(form, 'titel', 'Gevonden fiets')
      const stored = JSON.parse(localStorage.getItem(`${DRAFT_PREFIX}melding`)!)
      expect(stored.values).toEqual({ titel: 'Gevonden fiets' })
      expect(typeof stored.savedAt).toBe('number')
      form.remove()

      const again = await mount({ 'draft-key': 'melding' })
      expect(again.dirty).toBe(true)
      expect(field(again, 'titel').value).toBe('Gevonden fiets')
    })

    it('stays in memory without a key', async () => {
      const form = await mount()
      await type(form, 'titel', 'Gevonden fiets')
      expect(form.dirty).toBe(true)
      expect(localStorage.length).toBe(0)
    })

    it('is dropped when it is older than its lifetime', () => {
      const now = Date.UTC(2026, 9, 4, 12)
      const write = (hoursAgo: number): void =>
        localStorage.setItem(
          `${DRAFT_PREFIX}oud`,
          JSON.stringify({ savedAt: now - hoursAgo * 3_600_000, values: { titel: 'x' } }),
        )
      write(23)
      expect(readDraft('oud', 24, now)?.values).toEqual({ titel: 'x' })
      write(25)
      expect(readDraft('oud', 24, now)).toBeNull()
      expect(localStorage.getItem(`${DRAFT_PREFIX}oud`)).toBeNull()
      write(2)
      expect(readDraft('oud', 1, now)).toBeNull()
    })

    it('is dropped on a save, which the action bar reports', async () => {
      const form = await mount({ 'draft-key': 'melding' })
      await type(form, 'titel', 'Gevonden fiets')
      form.saved(new Date(2026, 9, 4, 10, 42))
      await form.updateComplete
      expect(localStorage.getItem(`${DRAFT_PREFIX}melding`)).toBeNull()
      expect(form.dirty).toBe(false)
      expect(form.values.titel).toBe('Gevonden fiets')
      const actions = form.querySelector<LintjeFormActions>('lintje-form-actions')!
      expect(actions.state).toBe('saved')
      await actions.updateComplete
      expect(actions.shadowRoot!.querySelector('[role="status"]')!.textContent).toContain(
        'Opgeslagen om 10:42',
      )
    })

    it('is thrown away by discardDraft(), and the saved values come back', async () => {
      const form = await mount({ 'draft-key': 'melding' })
      await type(form, 'titel', 'Gevonden fiets')
      form.discardDraft()
      await form.updateComplete
      expect(form.dirty).toBe(false)
      expect(field(form, 'titel').value).toBe('Onbeheerde tas')
      expect(localStorage.getItem(`${DRAFT_PREFIX}melding`)).toBeNull()
    })
  })
})

describe('a field that `values` does not name', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => document.body.replaceChildren())

  const blank = async (): Promise<LintjeForm> => {
    const form = await mount()
    form.values = {}
    const extra = document.createElement('lintje-text-input')
    Object.assign(extra, { name: 'extra', label: 'Extra', value: 'begin' })
    form.querySelector('lintje-form-section')!.append(extra)
    await new Promise((resolve) => setTimeout(resolve))
    await form.updateComplete
    return form
  }

  it('goes back to what it held when the draft is thrown away', async () => {
    const form = await blank()
    await type(form, 'extra', 'getypt')
    expect(form.dirty).toBe(true)
    form.discardDraft()
    await form.updateComplete
    expect(field(form, 'extra').value).toBe('begin')
    expect(form.collect().extra).toBe('begin')
    expect(form.dirty).toBe(false)
  })

  it('is no change once the reader typed it back', async () => {
    const form = await blank()
    await type(form, 'extra', 'x')
    await type(form, 'extra', 'begin')
    expect(form.dirty).toBe(false)
  })
})

const lines = (form: LintjeForm) =>
  form.shadowRoot!.querySelector('lintje-error-summary')?.items ?? []

describe('a field that leaves a form with errors', () => {
  afterEach(() => document.body.replaceChildren())
  it('takes its link along', async () => {
    const form = await mount()
    form.errors = { fields: { titel: 'Te kort.', plaats: 'Onbekend.' } }
    await form.updateComplete
    expect(lines(form).map((item) => item.field)).toEqual(['titel', 'plaats'])
    field(form, 'plaats').remove()
    await new Promise((resolve) => setTimeout(resolve))
    await form.updateComplete
    // The host's line stands, without a link to a field that is gone.
    expect(lines(form)).toEqual([
      { field: 'titel', label: 'Titel', message: 'Te kort.' },
      { message: 'Onbekend.' },
    ])
  })

  it('leaves the list of empty required fields', async () => {
    const form = await mount()
    const section = form.querySelector('lintje-form-section')!
    for (const name of ['a', 'b', 'c'])
      section.append(
        Object.assign(document.createElement('lintje-text-input'), {
          name,
          label: name,
          required: true,
        }),
      )
    await new Promise((resolve) => setTimeout(resolve))
    form.submit()
    await form.updateComplete
    expect(lines(form).map((item) => item.field)).toEqual(['a', 'b', 'c'])
    field(form, 'b').remove()
    await new Promise((resolve) => setTimeout(resolve))
    await form.updateComplete
    expect(lines(form).map((item) => item.field)).toEqual(['a', 'c'])
  })
})

describe('a form that is moved on the page', () => {
  afterEach(() => document.body.replaceChildren())

  it('stays busy and guards its draft', async () => {
    const form = await mount()
    await type(form, 'titel', 'Anders')
    form.busy = true
    await form.updateComplete
    const elsewhere = document.createElement('div')
    document.body.append(elsewhere)
    elsewhere.append(form)
    await form.updateComplete
    const actions = form.querySelector<LintjeFormActions>('lintje-form-actions')!
    await actions.updateComplete
    expect(field(form, 'titel').disabled).toBe(true)
    expect(form.querySelector('lintje-button[variant="primary"]')).toHaveProperty('busy', true)
    const leaving = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(leaving)
    expect(leaving.defaultPrevented).toBe(true)
    form.busy = false
    await form.updateComplete
    expect(field(form, 'titel').disabled).toBe(false)
  })

  it('drops the link to a field that left while the form stood nowhere', async () => {
    const form = await mount()
    form.errors = { fields: { titel: 'Te kort.', plaats: 'Onbekend.' } }
    await form.updateComplete
    form.remove()
    field(form, 'plaats').remove()
    document.body.append(form)
    await form.updateComplete
    expect(lines(form).map((item) => item.field)).toEqual(['titel', undefined])
  })

  it('leaves what stands in the other fields when only a field left meanwhile', async () => {
    const form = await mount()
    const native = Object.assign(document.createElement('input'), { name: 'naam' })
    form.append(native)
    form.values = { ...form.values, naam: 'Van de host', plaats: 'Delft' }
    await form.updateComplete
    native.value = 'Getypt'
    form.remove()
    field(form, 'plaats').remove()
    document.body.append(form)
    await form.updateComplete
    expect(native.value).toBe('Getypt')
  })

  it('forgets the value of a field that left meanwhile, and fills one that came', async () => {
    const form = await mount()
    form.values = { ...form.values, plaats: 'Delft', nieuw: 'Hallo' }
    await form.updateComplete
    form.remove()
    field(form, 'plaats').remove()
    form.values = { ...form.values, titel: 'Van de host' }
    form.append(
      Object.assign(document.createElement('lintje-text-input'), { name: 'nieuw', label: 'Nieuw' }),
    )
    document.body.append(form)
    await form.updateComplete
    expect(form.collect()).not.toHaveProperty('plaats')
    expect(field(form, 'nieuw')).toHaveProperty('value', 'Hallo')
    expect(field(form, 'titel')).toHaveProperty('value', 'Van de host')
  })
})
