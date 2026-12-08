/** The date input's arithmetic: reading, writing and moving a day. */
import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  clampDay,
  dayLabel,
  daysInMonth,
  endOfWeek,
  expandYear,
  formatDate,
  formatDateTime,
  instantOf,
  isIso,
  monthLabel,
  shownDayLabel,
  monthWeeks,
  parseDate,
  startOfWeek,
  todayIso,
  weekdayOf,
} from './date-format'

describe('parseDate()', () => {
  it('reads dd-mm-jjjj and the short forms, with three separators', () => {
    for (const text of [
      '03-10-2026',
      '3-10-2026',
      '3-10-26',
      '03.10.2026',
      '3/10/26',
      ' 3-10-2026 ',
    ]) {
      expect(parseDate(text, 2026)).toEqual({ kind: 'ok', iso: '2026-10-03' })
    }
  })

  it('reads eight or six digits in a row as day, month and year, as a number pad types them', () => {
    expect(parseDate('03102026', 2026)).toEqual({ kind: 'ok', iso: '2026-10-03' })
    expect(parseDate('031026', 2026)).toEqual({ kind: 'ok', iso: '2026-10-03' })
    expect(parseDate('310226', 2026)).toEqual({ kind: 'invalid', reason: 'day' })
    expect(parseDate('3102026', 2026)).toEqual({ kind: 'invalid', reason: 'format' })
    expect(parseDate('31026', 2026)).toEqual({ kind: 'invalid', reason: 'format' })
  })

  it('takes an ISO day as it stands', () => {
    expect(parseDate('2026-10-03')).toEqual({ kind: 'ok', iso: '2026-10-03' })
  })

  it('is empty for nothing and invalid for a day that does not exist', () => {
    expect(parseDate('   ')).toEqual({ kind: 'empty' })
    const day = { kind: 'invalid', reason: 'day' }
    const format = { kind: 'invalid', reason: 'format' }
    expect(parseDate('31-02-2026')).toEqual(day)
    expect(parseDate('29-02-2026')).toEqual(day)
    expect(parseDate('00-10-2026')).toEqual(day)
    expect(parseDate('3-13-2026')).toEqual(day)
    expect(parseDate('morgen')).toEqual(format)
    expect(parseDate('3-10-202')).toEqual(format)
    expect(parseDate('3-10/2026 12:00')).toEqual(format)
    expect(parseDate('2026-02-30')).toEqual(format)
  })

  it('knows a leap day', () => {
    expect(parseDate('29-02-2028')).toEqual({ kind: 'ok', iso: '2028-02-29' })
    expect(parseDate('29-02-2000')).toEqual({ kind: 'ok', iso: '2000-02-29' })
    expect(parseDate('29-02-1900')).toEqual({ kind: 'invalid', reason: 'day' })
  })
})

describe('expandYear()', () => {
  it('puts a two-digit year at most ten years ahead of the reference', () => {
    expect(expandYear(26, 2026)).toBe(2026)
    expect(expandYear(36, 2026)).toBe(2036)
    expect(expandYear(37, 2026)).toBe(1937)
    expect(expandYear(0, 2026)).toBe(2000)
    expect(expandYear(5, 2095)).toBe(2105)
  })
})

describe('formatDate()', () => {
  it('writes dd-mm-jjjj, and nothing for what is not a day', () => {
    expect(formatDate('2026-10-03')).toBe('03-10-2026')
    expect(formatDate(null)).toBe('')
    expect(formatDate('2026-02-31')).toBe('')
    expect(isIso('2026-10-03')).toBe(true)
    expect(isIso('03-10-2026')).toBe(false)
  })
})

describe('formatDateTime()', () => {
  it('writes dd-mm-jjjj uu:mm in the reader’s time zone', () => {
    expect(formatDateTime('2026-01-05T14:30')).toBe('05-01-2026 14:30')
    expect(formatDateTime('2026-01-05T09:05:59.250')).toBe('05-01-2026 09:05')
    // A moment in UTC shows in the zone the test runs in, whatever that is.
    const local = new Date(Date.UTC(2026, 0, 5, 13, 30))
    const time = [local.getHours(), local.getMinutes()].map((part) => String(part).padStart(2, '0'))
    expect(formatDateTime('2026-01-05T13:30:00Z')).toMatch(new RegExp(` ${time.join(':')}$`))
  })

  it('reads an offset as the moment it names', () => {
    expect(instantOf('2026-01-05T14:30:00+01:00')).toBe(Date.UTC(2026, 0, 5, 13, 30))
    expect(instantOf('2026-01-05T13:30:00.000Z')).toBe(Date.UTC(2026, 0, 5, 13, 30))
    expect(instantOf('2026-01-05T13:30:00.123456Z')).toBe(Date.UTC(2026, 0, 5, 13, 30, 0, 123))
    expect(instantOf('2026-01-05T08:00:00-05:30')).toBe(Date.UTC(2026, 0, 5, 13, 30))
    expect(instantOf('2026-01-05T14:30')).toBe(new Date(2026, 0, 5, 14, 30).getTime())
  })

  it('writes nothing for what is not an ISO date-time', () => {
    for (const value of [
      null,
      '',
      '2026-01-05',
      '05-01-2026 14:30',
      '5 Jan 2026 14:30',
      '2026-02-31T10:00',
      '2026-01-05T24:00',
    ]) {
      expect(formatDateTime(value)).toBe('')
      expect(instantOf(value)).toBeNull()
    }
  })
})

describe('moving a day', () => {
  it('adds days across months, years and the clock change', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26')
  })

  it('adds months, held to the end of a shorter month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15')
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15')
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28')
  })

  it('starts the week on Monday', () => {
    expect(weekdayOf('2026-10-05')).toBe(0)
    expect(weekdayOf('2026-10-04')).toBe(6)
    expect(startOfWeek('2026-10-03')).toBe('2026-09-28')
    expect(endOfWeek('2026-10-03')).toBe('2026-10-04')
  })

  it('holds a day between its bounds', () => {
    expect(clampDay('2026-10-03', '2026-10-05')).toBe('2026-10-05')
    expect(clampDay('2026-10-03', null, '2026-10-01')).toBe('2026-10-01')
    expect(clampDay('2026-10-03')).toBe('2026-10-03')
  })
})

describe('the month grid', () => {
  it('draws whole weeks from Monday to Sunday around the month', () => {
    const weeks = monthWeeks('2026-10-17')
    expect(weeks).toHaveLength(5)
    expect(weeks[0][0]).toBe('2026-09-28')
    expect(weeks[0][3]).toBe('2026-10-01')
    expect(weeks[4][6]).toBe('2026-11-01')
    for (const week of weeks) expect(week).toHaveLength(7)
  })

  it('has four rows for a February that starts on a Monday', () => {
    expect(daysInMonth(2027, 2)).toBe(28)
    expect(monthWeeks('2027-02-10')).toHaveLength(4)
  })

  it('has six rows when the month needs them', () => {
    // August 2026 starts on a Saturday and has 31 days.
    expect(monthWeeks('2026-08-01')).toHaveLength(6)
  })
})

describe('labels', () => {
  it('names the month and the day in Dutch', () => {
    expect(monthLabel('2026-10-03')).toBe('oktober 2026')
    expect(dayLabel('2026-10-03')).toBe('zaterdag 3 oktober 2026')
    expect(todayIso(new Date(2026, 9, 4, 23, 30))).toBe('2026-10-04')
  })

  it('writes the day a page shows: today named, the year only when it is another', () => {
    expect(shownDayLabel('2026-12-07', '2026-12-07')).toBe('Vandaag, maandag 7 december')
    expect(shownDayLabel('2026-12-03', '2026-12-07')).toBe('Donderdag 3 december')
    expect(shownDayLabel('2027-01-04', '2026-12-07')).toBe('Maandag 4 januari 2027')
    expect(shownDayLabel('2026-12-03', '2026-12-07', true)).toBe('Do 3 dec')
    expect(shownDayLabel('2026-12-07', '2026-12-07', true)).toBe('Vandaag, ma 7 dec')
  })
})
