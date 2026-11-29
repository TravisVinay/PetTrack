import { describe, expect, it } from 'vitest'
import {
  describeNextDose,
  describeSchedule,
  doseWindowStart,
  nextDoseDue,
  parseTime,
  todaysDoses,
  type Dose,
  type MedicationSchedule,
  type NextDose,
} from './schedule.ts'

// All times are local wall-clock times, like the app uses.
const at = (y: number, mo: number, d: number, h = 0, mi = 0) =>
  new Date(y, mo - 1, d, h, mi)
const dose = (date: Date): Dose => ({ given_at: date.toISOString() })

function med(overrides: Partial<MedicationSchedule> = {}): MedicationSchedule {
  return {
    frequency: 'daily',
    interval_days: null,
    times_of_day: ['08:00:00'],
    start_date: '2026-01-10',
    end_date: null,
    active: true,
    ...overrides,
  }
}

const due = (date: Date, overdue = false): NextDose => ({
  kind: 'due',
  at: date,
  overdue,
})

describe('parseTime', () => {
  it('reads Postgres and form times', () => {
    expect(parseTime('08:00:00')).toBe(480)
    expect(parseTime('20:30')).toBe(1230)
    expect(parseTime('7:05')).toBe(425)
    expect(parseTime('23:59:59.5')).toBe(1439)
  })

  it('rejects things that are not times', () => {
    for (const bad of ['', '8', '24:00', '12:60', 'noon', '08-00']) {
      expect(parseTime(bad)).toBeNull()
    }
  })
})

describe('nextDoseDue: once a day', () => {
  const daily = med()

  it('is due later today when today’s time has not come yet', () => {
    expect(nextDoseDue(daily, [], at(2026, 1, 12, 7))).toEqual(
      due(at(2026, 1, 12, 8)),
    )
  })

  it('is overdue once the time passes with no dose', () => {
    expect(nextDoseDue(daily, [], at(2026, 1, 12, 9))).toEqual(
      due(at(2026, 1, 12, 8), true),
    )
  })

  it('is overdue exactly at the time', () => {
    expect(nextDoseDue(daily, [], at(2026, 1, 12, 8))).toEqual(
      due(at(2026, 1, 12, 8), true),
    )
  })

  it('moves to tomorrow once today’s dose is given', () => {
    const doses = [dose(at(2026, 1, 12, 8, 5))]
    expect(nextDoseDue(daily, doses, at(2026, 1, 12, 9))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('counts a dose given a little early', () => {
    const doses = [dose(at(2026, 1, 12, 7, 30))]
    expect(nextDoseDue(daily, doses, at(2026, 1, 12, 7, 45))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('counts a late dose for the missed time (no double dose)', () => {
    const doses = [dose(at(2026, 1, 12, 21))]
    expect(nextDoseDue(daily, doses, at(2026, 1, 12, 22))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('does not count yesterday’s dose for today', () => {
    const doses = [dose(at(2026, 1, 11, 8))]
    expect(nextDoseDue(daily, doses, at(2026, 1, 12, 9))).toEqual(
      due(at(2026, 1, 12, 8), true),
    )
  })

  it('only looks at the latest missed time, not older ones', () => {
    expect(nextDoseDue(daily, [], at(2026, 1, 20, 9))).toEqual(
      due(at(2026, 1, 20, 8), true),
    )
  })

  it('ignores doses with a time in the future', () => {
    const doses = [dose(at(2026, 1, 12, 23))]
    expect(nextDoseDue(daily, doses, at(2026, 1, 12, 9))).toEqual(
      due(at(2026, 1, 12, 8), true),
    )
  })

  it('stays overdue into the evening, then gives up on a missed dose', () => {
    // Cutoff is three-quarters of the way to tomorrow's dose: 2 AM.
    expect(nextDoseDue(daily, [], at(2026, 1, 12, 21))).toEqual(
      due(at(2026, 1, 12, 8), true),
    )
    expect(nextDoseDue(daily, [], at(2026, 1, 13, 1, 59))).toEqual(
      due(at(2026, 1, 12, 8), true),
    )
    expect(nextDoseDue(daily, [], at(2026, 1, 13, 2))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('counts a dose given just before the next time as that one, after a miss', () => {
    // Yesterday was missed; a dose at 7:50 AM is today's, not yesterday's
    // late one, so it doesn't prompt another dose at 8:00.
    const doses = [dose(at(2026, 1, 13, 7, 50))]
    expect(nextDoseDue(daily, doses, at(2026, 1, 13, 7, 55))).toEqual(
      due(at(2026, 1, 14, 8)),
    )
  })

  it('treats a missing time as 9:00 AM', () => {
    expect(
      nextDoseDue(med({ times_of_day: [] }), [], at(2026, 1, 12, 6)),
    ).toEqual(due(at(2026, 1, 12, 9)))
  })
})

describe('nextDoseDue: twice a day', () => {
  const twice = med({ times_of_day: ['20:00:00', '08:00:00'] })

  it('goes morning, evening, next morning as doses are given', () => {
    const morning = dose(at(2026, 1, 12, 8))
    const evening = dose(at(2026, 1, 12, 20, 15))

    expect(nextDoseDue(twice, [], at(2026, 1, 12, 7))).toEqual(
      due(at(2026, 1, 12, 8)),
    )
    expect(nextDoseDue(twice, [morning], at(2026, 1, 12, 12))).toEqual(
      due(at(2026, 1, 12, 20)),
    )
    expect(nextDoseDue(twice, [morning, evening], at(2026, 1, 12, 21))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('flags the evening dose as overdue once it is late', () => {
    const morning = dose(at(2026, 1, 12, 8))
    expect(nextDoseDue(twice, [morning], at(2026, 1, 12, 21))).toEqual(
      due(at(2026, 1, 12, 20), true),
    )
  })

  it('counts a morning dose given at 1 PM for the morning, not the evening', () => {
    const late = dose(at(2026, 1, 12, 13))
    expect(nextDoseDue(twice, [late], at(2026, 1, 12, 14))).toEqual(
      due(at(2026, 1, 12, 20)),
    )
  })

  it('counts the evening dose given early (after the halfway point)', () => {
    // Morning dose given, evening one given at 3 PM.
    const doses = [dose(at(2026, 1, 12, 8)), dose(at(2026, 1, 12, 15))]
    expect(nextDoseDue(twice, doses, at(2026, 1, 12, 16))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('skips a missed morning dose given close to the evening time', () => {
    // Morning missed; a dose at 6 PM (after the 5 PM cutoff) is the evening one.
    const doses = [dose(at(2026, 1, 12, 18))]
    expect(nextDoseDue(twice, doses, at(2026, 1, 12, 18, 30))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('counts last night’s late dose only for last night', () => {
    // Evening dose given at 2 AM: covers last night, not this morning.
    const doses = [dose(at(2026, 1, 13, 2))]
    expect(nextDoseDue(twice, doses, at(2026, 1, 13, 3))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })
})

describe('nextDoseDue: every N days', () => {
  const every3 = med({ frequency: 'every_n_days', interval_days: 3 })

  it('is due on the start day, then every third day', () => {
    expect(nextDoseDue(every3, [], at(2026, 1, 9, 12))).toEqual(
      due(at(2026, 1, 10, 8)),
    )
    const given = [dose(at(2026, 1, 10, 8))]
    expect(nextDoseDue(every3, given, at(2026, 1, 10, 9))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
    expect(nextDoseDue(every3, given, at(2026, 1, 12, 23))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('stays overdue on the days in between if a dose was missed', () => {
    expect(nextDoseDue(every3, [], at(2026, 1, 14, 12))).toEqual(
      due(at(2026, 1, 13, 8), true),
    )
  })

  it('accepts a late dose the next day', () => {
    const late = [dose(at(2026, 1, 14, 10))]
    expect(nextDoseDue(every3, late, at(2026, 1, 14, 11))).toEqual(
      due(at(2026, 1, 16, 8)),
    )
  })

  it('counts a dose given the evening before as early', () => {
    const early = [dose(at(2026, 1, 12, 20))]
    expect(nextDoseDue(every3, early, at(2026, 1, 12, 21))).toEqual(
      due(at(2026, 1, 16, 8)),
    )
  })

  it('has no schedule without a valid interval', () => {
    const broken = med({ frequency: 'every_n_days', interval_days: null })
    expect(nextDoseDue(broken, [], at(2026, 1, 12))).toEqual({
      kind: 'as_needed',
    })
  })
})

describe('nextDoseDue: weekly', () => {
  // 2026-01-10 is a Saturday.
  const weekly = med({ frequency: 'weekly', times_of_day: ['18:00'] })

  it('is due on the same weekday as the start date', () => {
    expect(nextDoseDue(weekly, [], at(2026, 1, 12, 9))).toEqual(
      due(at(2026, 1, 10, 18), true),
    )
    const given = [dose(at(2026, 1, 10, 18))]
    expect(nextDoseDue(weekly, given, at(2026, 1, 12, 9))).toEqual(
      due(at(2026, 1, 17, 18)),
    )
  })

  it('keeps counting weeks far from the start', () => {
    const given = [dose(at(2026, 3, 14, 18, 30))]
    expect(nextDoseDue(weekly, given, at(2026, 3, 15, 9))).toEqual(
      due(at(2026, 3, 21, 18)),
    )
  })

  it('stays on the same local time across a daylight-saving change', () => {
    // US clocks change on 2026-03-08; the time of day must not drift.
    const result = nextDoseDue(weekly, [], at(2026, 3, 9, 9))
    expect(result).toEqual(due(at(2026, 3, 7, 18), true))
    const later = nextDoseDue(
      weekly,
      [dose(at(2026, 3, 7, 18))],
      at(2026, 3, 9, 9),
    )
    expect(later.kind === 'due' && later.at.getHours()).toBe(18)
  })
})

describe('nextDoseDue: start, end, stopped, as needed', () => {
  it('waits for a start date in the future', () => {
    expect(
      nextDoseDue(med({ start_date: '2026-02-01' }), [], at(2026, 1, 12, 9)),
    ).toEqual(due(at(2026, 2, 1, 8)))
  })

  it('is due through the last day, then finished', () => {
    const course = med({ end_date: '2026-01-12' })
    expect(nextDoseDue(course, [], at(2026, 1, 12, 7))).toEqual(
      due(at(2026, 1, 12, 8)),
    )
    expect(nextDoseDue(course, [], at(2026, 1, 12, 9))).toEqual(
      due(at(2026, 1, 12, 8), true),
    )
    expect(
      nextDoseDue(course, [dose(at(2026, 1, 12, 8))], at(2026, 1, 12, 9)),
    ).toEqual({ kind: 'finished' })
    expect(nextDoseDue(course, [], at(2026, 1, 13, 1))).toEqual({
      kind: 'finished',
    })
  })

  it('ends an every-N-days course on its last scheduled day', () => {
    // Doses on the 10th and 13th; the 15th isn't a dose day, so it's over.
    const course = med({
      frequency: 'every_n_days',
      interval_days: 3,
      end_date: '2026-01-15',
    })
    const doses = [dose(at(2026, 1, 10, 8)), dose(at(2026, 1, 13, 8))]
    expect(nextDoseDue(course, doses, at(2026, 1, 13, 9))).toEqual({
      kind: 'finished',
    })
  })

  it('is finished if the end date is before the start date', () => {
    expect(
      nextDoseDue(med({ end_date: '2026-01-01' }), [], at(2026, 1, 1)),
    ).toEqual({ kind: 'finished' })
  })

  it('is stopped when not active, whatever the schedule', () => {
    expect(nextDoseDue(med({ active: false }), [], at(2026, 1, 12))).toEqual({
      kind: 'stopped',
    })
  })

  it('has no due time when given as needed', () => {
    expect(
      nextDoseDue(med({ frequency: 'as_needed' }), [], at(2026, 1, 12)),
    ).toEqual({ kind: 'as_needed' })
  })
})

describe('nextDoseDue: late doses are not counted twice', () => {
  it('a late dose after midnight does not cover the next morning too', () => {
    // Missed 8 AM on the 12th, given at 1 AM (before the 2 AM cutoff).
    const daily = med()
    const doses = [dose(at(2026, 1, 13, 1))]
    expect(nextDoseDue(daily, doses, at(2026, 1, 13, 7))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
    expect(nextDoseDue(daily, doses, at(2026, 1, 13, 9))).toEqual(
      due(at(2026, 1, 13, 8), true),
    )
  })

  it('a late morning dose does not cover the evening once it passes', () => {
    // Morning missed, given at 3:30 PM (before the 5 PM cutoff).
    const twice = med({ times_of_day: ['08:00', '20:00'] })
    const doses = [dose(at(2026, 1, 12, 15, 30))]
    expect(nextDoseDue(twice, doses, at(2026, 1, 12, 16))).toEqual(
      due(at(2026, 1, 12, 20)),
    )
    expect(nextDoseDue(twice, doses, at(2026, 1, 12, 21))).toEqual(
      due(at(2026, 1, 12, 20), true),
    )
  })

  it('still counts an early evening dose after the evening time passes', () => {
    const twice = med({ times_of_day: ['08:00', '20:00'] })
    const doses = [dose(at(2026, 1, 12, 8)), dose(at(2026, 1, 12, 15))]
    expect(nextDoseDue(twice, doses, at(2026, 1, 12, 21))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })

  it('a late morning dose then the evening dose leaves the next morning owed', () => {
    const twice = med({ times_of_day: ['08:00', '20:00'] })
    const doses = [dose(at(2026, 1, 12, 15, 30)), dose(at(2026, 1, 12, 20))]
    expect(nextDoseDue(twice, doses, at(2026, 1, 13, 9))).toEqual(
      due(at(2026, 1, 13, 8), true),
    )
  })
})

describe('nextDoseDue: clocks that disagree', () => {
  it('counts a dose stamped a minute ahead of this phone’s clock', () => {
    const doses = [dose(at(2026, 1, 12, 9, 1))]
    expect(nextDoseDue(med(), doses, at(2026, 1, 12, 9))).toEqual(
      due(at(2026, 1, 13, 8)),
    )
  })
})

describe('todaysDoses', () => {
  const twice = med({ times_of_day: ['08:00', '20:00'] })
  const statuses = (slots: ReturnType<typeof todaysDoses>) =>
    slots.map((s) => [s.at.getHours(), s.status])

  it('lists today’s times as next and later before any are due', () => {
    expect(statuses(todaysDoses(twice, [], at(2026, 1, 12, 7)))).toEqual([
      [8, 'next'],
      [20, 'later'],
    ])
  })

  it('marks the owed dose overdue once its time passes', () => {
    expect(statuses(todaysDoses(twice, [], at(2026, 1, 12, 9)))).toEqual([
      [8, 'overdue'],
      [20, 'later'],
    ])
  })

  it('shows which dose covered which time', () => {
    const morning = dose(at(2026, 1, 12, 8, 5))
    const slots = todaysDoses(twice, [morning], at(2026, 1, 12, 9))
    expect(statuses(slots)).toEqual([
      [8, 'given'],
      [20, 'next'],
    ])
    expect(slots[0].dose).toBe(morning)
    expect(slots[1].dose).toBeNull()
  })

  it('marks a skipped dose as missed', () => {
    // Morning never given; at 6 PM it is past the 5 PM cutoff.
    expect(statuses(todaysDoses(twice, [], at(2026, 1, 12, 18)))).toEqual([
      [8, 'missed'],
      [20, 'next'],
    ])
  })

  it('counts an early evening dose against the evening', () => {
    const doses = [dose(at(2026, 1, 12, 8)), dose(at(2026, 1, 12, 15))]
    expect(statuses(todaysDoses(twice, doses, at(2026, 1, 12, 16)))).toEqual([
      [8, 'given'],
      [20, 'given'],
    ])
  })

  it('puts last night’s overdue dose first', () => {
    // Morning on the 11th given, evening not; it's 1 AM on the 12th.
    const doses = [dose(at(2026, 1, 11, 8))]
    const slots = todaysDoses(twice, doses, at(2026, 1, 12, 1))
    expect(
      slots.map((s) => [s.at.getDate(), s.at.getHours(), s.status]),
    ).toEqual([
      [11, 20, 'overdue'],
      [12, 8, 'later'],
      [12, 20, 'later'],
    ])
  })

  it('is empty on days between every-N-days doses', () => {
    const every3 = med({ frequency: 'every_n_days', interval_days: 3 })
    const given = [dose(at(2026, 1, 10, 8))]
    expect(todaysDoses(every3, given, at(2026, 1, 11, 9))).toEqual([])
    expect(statuses(todaysDoses(every3, given, at(2026, 1, 13, 7)))).toEqual([
      [8, 'next'],
    ])
  })

  it('still shows a missed every-N-days dose on the days after', () => {
    const every3 = med({ frequency: 'every_n_days', interval_days: 3 })
    expect(statuses(todaysDoses(every3, [], at(2026, 1, 14, 9)))).toEqual([
      [8, 'overdue'],
    ])
  })

  it('shows the weekly dose only on its weekday', () => {
    const weekly = med({ frequency: 'weekly', times_of_day: ['18:00'] })
    expect(todaysDoses(weekly, [], at(2026, 1, 16, 9))).toEqual([]) // Friday
    expect(statuses(todaysDoses(weekly, [], at(2026, 1, 17, 9)))).toEqual([
      [18, 'next'],
    ])
  })

  it('is empty for stopped, as-needed, not-started and finished meds', () => {
    const now = at(2026, 1, 12, 9)
    expect(todaysDoses(med({ active: false }), [], now)).toEqual([])
    expect(todaysDoses(med({ frequency: 'as_needed' }), [], now)).toEqual([])
    expect(todaysDoses(med({ start_date: '2026-02-01' }), [], now)).toEqual([])
    expect(todaysDoses(med({ end_date: '2026-01-11' }), [], now)).toEqual([])
  })

  it('shows the last day of a course, then nothing once it is given', () => {
    const course = med({ end_date: '2026-01-12' })
    const now = at(2026, 1, 12, 9)
    expect(statuses(todaysDoses(course, [], now))).toEqual([[8, 'overdue']])
    expect(
      statuses(todaysDoses(course, [dose(at(2026, 1, 12, 8))], now)),
    ).toEqual([[8, 'given']])
  })
})

describe('doseWindowStart', () => {
  it('starts after the late cutoff two days of slots back', () => {
    const twice = med({ times_of_day: ['08:00', '20:00'] })
    // Latest slot is the 12th 8 PM; anchor is the 10th 8 PM, whose
    // predecessor (10th 8 AM) has its cutoff at 5 PM.
    expect(doseWindowStart(twice, at(2026, 1, 12, 21))).toEqual(
      at(2026, 1, 10, 17),
    )
    // Latest slot is the 13th 8 AM; anchor is the 11th 8 AM.
    expect(doseWindowStart(twice, at(2026, 1, 13, 9))).toEqual(
      at(2026, 1, 11, 5),
    )
  })

  it('starts at the start date early in the course', () => {
    expect(doseWindowStart(med(), at(2026, 1, 9))).toEqual(at(2026, 1, 10))
    expect(doseWindowStart(med(), at(2026, 1, 10, 9))).toEqual(at(2026, 1, 10))
    expect(doseWindowStart(med(), at(2026, 1, 12, 9))).toEqual(at(2026, 1, 10))
  })

  it('is null without a schedule', () => {
    expect(
      doseWindowStart(med({ frequency: 'as_needed' }), at(2026, 1, 12)),
    ).toBeNull()
  })
})

describe('describeNextDose', () => {
  const now = at(2026, 1, 12, 12)

  it('says when the next dose is due', () => {
    expect(describeNextDose(due(at(2026, 1, 12, 20)), now, 'en-US')).toBe(
      'Due today at 8:00 PM',
    )
    expect(describeNextDose(due(at(2026, 1, 13, 8)), now, 'en-US')).toBe(
      'Due tomorrow at 8:00 AM',
    )
    expect(describeNextDose(due(at(2026, 1, 16, 8)), now, 'en-US')).toBe(
      'Due Fri, Jan 16 at 8:00 AM',
    )
  })

  it('says how overdue it is', () => {
    expect(describeNextDose(due(at(2026, 1, 12, 8), true), now, 'en-US')).toBe(
      'Overdue since 8:00 AM',
    )
    expect(describeNextDose(due(at(2026, 1, 11, 20), true), now, 'en-US')).toBe(
      'Overdue since yesterday at 8:00 PM',
    )
  })

  it('names the other states', () => {
    expect(describeNextDose({ kind: 'as_needed' }, now)).toBe('As needed')
    expect(describeNextDose({ kind: 'stopped' }, now)).toBe('Stopped')
    expect(describeNextDose({ kind: 'finished' }, now)).toBe('Course finished')
  })
})

describe('describeSchedule', () => {
  it('describes each frequency', () => {
    expect(describeSchedule(med(), 'en-US')).toBe('Once a day · 8:00 AM')
    expect(
      describeSchedule(med({ times_of_day: ['20:00', '08:00'] }), 'en-US'),
    ).toBe('Twice a day · 8:00 AM, 8:00 PM')
    expect(
      describeSchedule(
        med({ times_of_day: ['08:00', '14:00', '20:00'] }),
        'en-US',
      ),
    ).toBe('3 times a day · 8:00 AM, 2:00 PM, 8:00 PM')
    expect(
      describeSchedule(
        med({ frequency: 'every_n_days', interval_days: 3 }),
        'en-US',
      ),
    ).toBe('Every 3 days · 8:00 AM')
    expect(describeSchedule(med({ frequency: 'weekly' }), 'en-US')).toBe(
      'Weekly on Saturdays · 8:00 AM',
    )
    expect(describeSchedule(med({ frequency: 'as_needed' }))).toBe('As needed')
  })
})
