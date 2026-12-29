import { describe, expect, it } from 'vitest'

import { leftIn, pulseDays, stepOf, weeksOf } from '..'

describe('the days of the last 13 weeks', () => {
  it('should begin with a Monday and end with today', () => {
    for (const [today, count] of [
      ['2026-12-28', 85],
      ['2026-12-29', 86],
      ['2027-01-03', 91]
    ] as const) {
      const days = pulseDays(today)
      expect(days).toHaveLength(count)
      expect([days[0], days.at(-1)]).toEqual(['2026-10-05', today])
      expect(weeksOf(days)).toHaveLength(13)
    }
  })
})

describe('the step of a day', () => {
  it('should be the strongest only for a day with much', () => {
    expect([0, 1, 3, 8].map((amount) => stepOf(amount, 3))).toEqual([0, 1, 2, 4])
    expect([0, 1, 50, 100].map((amount) => stepOf(amount, 100))).toEqual([0, 1, 2, 4])
  })
})

describe('what is left of a sprint', () => {
  const sprint = {
    projectId: 'p',
    trackerId: 't',
    number: 4,
    days: { first: '2026-12-21', last: '2026-12-24' },
    tickets: 4,
    underWay: [],
    finished: [{ at: null }, { at: new Date(2026, 11, 22, 23, 30).toISOString() }]
  }

  it('should go down on the day of the person, and say nothing of what comes', () => {
    expect(leftIn(sprint, '2026-12-23')).toEqual([
      { day: '2026-12-21', left: 3, steady: 3 },
      { day: '2026-12-22', left: 2, steady: 2 },
      { day: '2026-12-23', left: 2, steady: 1 },
      { day: '2026-12-24', left: undefined, steady: 0 }
    ])
  })
})
