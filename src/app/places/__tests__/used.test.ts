import { describe, expect, it } from 'vitest'

import { closed, nowhere, opened, type Place, placeFrom, renamed } from '../sides'
import { byUse, MOST_TABS, tooMany, withUse } from '../used'

const never = () => false

const open = (place: Place, ...ids: readonly string[]) =>
  ids.reduce((before, id) => withUse(opened(before, id), before), place)

const numbered = (count: number) => Array.from({ length: count }, (_, at) => `t${at}`)

describe('the tabs that a side keeps', () => {
  it('should be ordered by when the person used them', () => {
    const place = open(nowhere, 'a', 'b', 'c', 'a')
    expect(byUse(place, place.sides[0])).toEqual(['a', 'c', 'b'])
  })

  it('should take those that nobody used yet from the right, as after an update', () => {
    const place = open({ sides: [{ tabs: ['a', 'b', 'c'], itemId: 'a' }], at: 0 }, 'd')
    expect(byUse(place, place.sides[0])).toEqual(['d', 'a', 'c', 'b'])
  })

  it('should lose the one that was unused the longest once there are too many', () => {
    const full = open(nowhere, ...numbered(MOST_TABS), 't0')
    expect(tooMany(full, full.sides[0], never)).toEqual([])
    const place = open(full, 'new')
    expect(tooMany(place, place.sides[0], never)).toEqual(['t1'])
  })

  it('should never lose one that is held, nor the one on screen', () => {
    const place = open(nowhere, ...numbered(MOST_TABS + 2))
    expect(tooMany(place, place.sides[0], (id) => id === 't0')).toEqual(['t1', 't2'])
    expect(tooMany(place, place.sides[0], () => true)).toEqual([])
    const shown = { ...place, sides: [{ ...place.sides[0], itemId: 't0' }] } as const
    expect(tooMany(shown, shown.sides[0], never)).toEqual(['t1', 't2'])
  })

  it('should keep the order at the next launch, with other names, and without what is closed', () => {
    const place = open(nowhere, 'a', 'b', 'c', 'a')
    expect(placeFrom(JSON.parse(JSON.stringify(place)))?.used).toEqual(['a', 'c', 'b'])
    expect(renamed(place, (id) => `${id}2`).used).toEqual(['a2', 'c2', 'b2'])
    expect(withUse(closed(place, ['c']), place).used).toEqual(['a', 'b'])
  })
})
