import { expect, it } from 'vitest'

import { dayAfter, dayName, dayOf, innerDay, nearDays, onDay, shortDayName } from '../days'

it('should be the day where the person is, whatever the hour', () => {
  expect(dayOf(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01')
  expect(dayOf(new Date(2027, 0, 1, 23, 59))).toBe('2027-01-01')
})

it('should count over months, years and changes of the clocks', () => {
  expect(dayAfter('2026-12-31', 1)).toBe('2027-01-01')
  expect(dayAfter('2028-03-01', -1)).toBe('2028-02-29')
  expect(dayAfter('2027-03-01', 60)).toBe('2027-04-30')
})

it('should name a day by how far it is', () => {
  const names = [0, 1, -1, 2, 6, -6, 7, -7, 400].map((count) => dayName(dayAfter('2027-01-13', count), '2027-01-13'))
  expect(names).toEqual([
    'Today',
    'Tomorrow',
    'Yesterday',
    'Friday',
    'Tuesday',
    'Thursday',
    '20 January',
    '6 January',
    '17 February 2028'
  ])
})

it('should name a day in the middle of a sentence', () => {
  const words = [0, 1, -1, 2, 7].map((count) => onDay(dayAfter('2027-01-13', count), '2027-01-13'))
  expect(words).toEqual(['today', 'tomorrow', 'yesterday', 'on Friday', 'on 20 January'])
  expect(['Tomorrow, 09:30', 'Friday, 09:30'].map(innerDay)).toEqual(['tomorrow, 09:30', 'Friday, 09:30'])
})

it('should shorten the name of a day, and add the year only when it is far', () => {
  const names = [1, 5, 9, -9, 400].map((count) => shortDayName(dayAfter('2026-12-29', count), '2026-12-29'))
  expect(names).toEqual(['Tomorrow', 'Sunday', '7 Jan', '20 Dec', '2 Feb 2028'])
})

it('should offer the next Monday, but once', () => {
  const offered = (today: string) => nearDays(today).map(({ name, day }) => `${name} ${day}`)
  // A Monday, a Saturday and a Sunday.
  expect(offered('2027-01-11')[2]).toBe('Next Monday 2027-01-18')
  expect(offered('2027-01-16')[2]).toBe('Monday 2027-01-18')
  expect(offered('2027-01-17')).toEqual(['Today 2027-01-17', 'Tomorrow 2027-01-18'])
})
