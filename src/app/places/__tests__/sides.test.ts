import { describe, expect, it } from 'vitest'

import { closed, itemIn, joined, movedAcross, movedWithin, opened, openedBeside, type Place, replaced } from '../sides'

/** Reads "a b* | c*", where a star is on what is on screen and the last sign says which side is in use. */
const place = (text: string, at: 0 | 1 = 0): Place => {
  const [first, second] = text.split('|').map((part) => {
    const names = part.trim().split(/\s+/).filter(Boolean)
    return {
      tabs: names.map((name) => name.replaceAll('*', '')),
      itemId: names.find((name) => name.endsWith('*'))?.replaceAll('*', '')
    }
  })
  return { sides: [first, second], at }
}

const said = ({ sides, at }: Place) =>
  `${sides
    .flatMap((side) => (side ? side.tabs.map((id) => id + (id === side.itemId ? '*' : '')).join(' ') : []))
    .join(' | ')} @${at}`

describe('two sides of the page', () => {
  it.each([
    ['a new one on the side in use', place('a* | b*', 1), 'c', 'a* | b c* @1'],
    ['one in sight where it is', place('a* | b*'), 'b', 'a* | b* @1'],
    ['one with a tab where that is', place('a* | b c*'), 'b', 'a* | b* c @1'],
    ['one of both on the one in use', place('a b* | a c*', 1), 'a', 'a b* | a* c @1']
  ])('should open %s', (_, from, id, to) => {
    expect(said(opened(from, id))).toBe(to)
  })

  it('should open on the other side, and make it when there is none', () => {
    expect(said(openedBeside(place('a*'), 'a'))).toBe('a* | a* @1')
    expect(said(openedBeside(place('a* | b*', 1), 'b'))).toBe('a b* | b* @0')
  })

  it.each([
    ['a neighbour takes its place', place('a* b | c*'), 'a', 'b* | c* @0'],
    ['the left side has none left', place('a* | b* c', 1), 'a', 'b* c @0'],
    ['the right side has none left', place('a* | b*', 1), 'b', 'a* @0'],
    ['the home page stays', place('a | b*'), 'a', ' | b* @0'],
    ['it is on both sides', place('a* b | a*', 1), 'a', 'b* @0']
  ])('should close a tab so that %s', (_, from, id, to) => {
    expect(said(closed(from, [id]))).toBe(to)
  })

  it('should close a tab on one side alone', () => {
    expect(said(closed(place('a* b | a* c', 1), ['a'], 1))).toBe('a* b | c* @1')
  })

  it.each([
    ['with a new side', place('a b*'), 0, null, 'a* | b* @1'],
    ["from the home page's side", place('b*'), 0, null, ' | b* @1'],
    ['before another', place('a b* | c d*'), 0, 'd', 'a* | c b* d @1'],
    ['and close what it leaves', place('b* | c*'), 0, null, 'c b* @0'],
    ['to the left', place('a* | b* c', 1), 1, null, 'a b* | c* @0']
  ] as const)('should move a tab across %s', (_, from, side, before, to) => {
    expect(said(movedAcross(from, 'b', side, before))).toBe(to)
  })

  it('should show something in the tab of something else on the side in use alone', () => {
    expect(said(replaced(place('a* b | a* c', 1), 'a', 'd'))).toBe('a* b | d* c @1')
    expect(said(replaced(place('a* b c'), 'a', 'b'))).toBe('b* c @0')
  })

  it('should have an order of their own', () => {
    expect(said(movedWithin(place('a* b | a* b'), 'b', 1, 'a'))).toBe('a* b | b a* @0')
  })

  it('should become one with all tabs, where the other side stays on screen', () => {
    expect(said(joined(place('a* b | b c*', 1), 0))).toBe('a b c* @0')
    expect(said(joined(place('a* b | b c*', 1), 1))).toBe('a* b c @0')
  })

  it('should stay as they are under Home', () => {
    const covered = { ...place('a* | b*', 1), isHome: true }
    expect(itemIn(covered)).toBeUndefined()
    expect(said(opened(covered, 'b'))).toBe('a* | b* @1')
  })
})
