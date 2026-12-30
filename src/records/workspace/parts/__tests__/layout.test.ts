import { expect, it } from 'vitest'

import { moveBy, moveTo, type PageLayout, partsOf, putBack, type Step, takeOff } from '../layout'
import type { PartId } from '../parts'

const layout: PageLayout = {
  rows: [['projects'], ['needs', 'continue'], ['finished', 'sprints', 'activity']],
  off: ['pins']
}

const sizesOf = (layout: PageLayout, isShown?: (id: PartId) => boolean) =>
  partsOf(layout, isShown).map(({ id, size }) => `${id} ${size}`)

it('should share a row equally among the parts that are shown in it', () => {
  expect(sizesOf(layout)).toEqual([
    ...['projects large', 'needs medium', 'continue medium'],
    ...['finished small', 'sprints small', 'activity small']
  ])
  expect(sizesOf(layout, (id) => id !== 'needs' && id !== 'sprints')).toEqual([
    ...['projects large', 'continue large', 'finished medium', 'activity medium']
  ])
})

it('should move a part into a row, within its own and into a new one, and leave no row empty', () => {
  expect(moveTo(layout, 'projects', { row: 1, at: 1 }).rows).toEqual([
    ['needs', 'projects', 'continue'],
    ['finished', 'sprints', 'activity']
  ])
  expect(moveTo(layout, 'finished', { row: 2, at: 3 }).rows[2]).toEqual(['sprints', 'activity', 'finished'])
  expect(moveTo(layout, 'continue', { row: 0 }).rows.slice(0, 3)).toEqual([['continue'], ['projects'], ['needs']])
  expect(moveTo(layout, 'pins', { row: 0, at: 0 })).toEqual({
    rows: [['pins', 'projects'], ...layout.rows.slice(1)],
    off: []
  })
})

it('should give the same layout where nothing changes, and never put a fourth part into a row', () => {
  expect(moveTo(layout, 'needs', { row: 1, at: 1 })).toBe(layout)
  expect(moveTo(layout, 'projects', { row: 1 })).toBe(layout)
  expect(moveTo(layout, 'projects', { row: 2, at: 1 })).toBe(layout)
})

it('should take a part off, whose room the others get, and put it back in a row of its own at the end', () => {
  const without = takeOff(layout, 'needs')
  expect(sizesOf(without).slice(0, 2)).toEqual(['projects large', 'continue large'])
  expect(without.off).toEqual(['pins', 'needs'])
  expect(takeOff(layout, 'projects').rows).toHaveLength(2)

  expect(putBack(without, 'needs').rows.at(-1)).toEqual(['needs'])
})

const by = (id: PartId, ...steps: readonly Step[]) => steps.reduce((now, step) => moveBy(now, id, step), layout)

it('should move by steps within a row, out of it, into the next one and past a full one', () => {
  expect(by('needs', 'right').rows[1]).toEqual(['continue', 'needs'])
  expect(by('needs', 'left')).toBe(layout)
  expect(by('continue', 'right')).toBe(layout)
  expect(by('continue', 'up').rows.slice(0, 3)).toEqual([['projects'], ['continue'], ['needs']])
  expect(by('continue', 'up', 'up').rows.slice(0, 2)).toEqual([['projects', 'continue'], ['needs']])
  expect(by('needs', 'down').rows.slice(0, 3)).toEqual([['projects'], ['continue'], ['needs']])
  expect(by('needs', 'down', 'down').rows.slice(1)).toEqual([
    ['continue'],
    ['finished', 'sprints', 'activity'],
    ['needs']
  ])
  expect(by('needs', 'down', 'down', 'down', 'up').rows.slice(1, 3)).toEqual([['continue'], ['needs']])
  expect(by('projects', 'up')).toBe(layout)
})
