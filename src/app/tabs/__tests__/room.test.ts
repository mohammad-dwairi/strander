import { describe, expect, it } from 'vitest'

import { withoutRoom } from '../room'

/** A row of that width, with tabs of 100. */
const row = (width: number, count = 5) => ({
  width,
  gap: 4,
  more: 50,
  widths: new Map(Array.from({ length: count }, (_, at) => [`t${at}`, 100]))
})

const used = ['t4', 't2', 't0', 't1', 't3']

describe('the tabs without room', () => {
  it('should be none while all fit', () => {
    expect(withoutRoom(row(516), used, 't4')).toEqual([])
  })

  it('should be those that were used the longest ago, with room for their button', () => {
    expect(withoutRoom(row(515 - 1), used, 't4')).toEqual(['t3'])
    expect(withoutRoom(row(362), used, 't4')).toEqual(['t1', 't3'])
    expect(withoutRoom(row(361), used, 't4')).toEqual(['t0', 't1', 't3'])
  })

  it('should never be the one on screen', () => {
    expect(withoutRoom(row(60), used, 't3')).toEqual(['t4', 't2', 't0', 't1'])
  })

  it('should not count what has no tab in the row', () => {
    expect(withoutRoom(row(208, 2), used, 't0')).toEqual([])
  })
})
