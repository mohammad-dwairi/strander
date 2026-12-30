import { expect, it } from 'vitest'

import type { PartId, Row } from '@records/workspace'
import { type Box, targetAt } from '../spot'

const rows: readonly Row[] = [['reminders', 'workspaces'], ['continue'], ['activity', 'pins', 'projects']]

const boxes: Readonly<Partial<Record<PartId, Box>>> = {
  reminders: { left: 0, top: 0, width: 465, height: 200 },
  workspaces: { left: 495, top: 0, width: 465, height: 200 },
  continue: { left: 0, top: 240, width: 960, height: 300 },
  activity: { left: 0, top: 580, width: 300, height: 200 },
  pins: { left: 330, top: 580, width: 300, height: 200 },
  projects: { left: 660, top: 580, width: 300, height: 200 }
}

const target = (id: PartId, x: number, y: number) =>
  targetAt(id, rows, (part) => boxes[part]!, { row: 40, column: 30 }, { x, y }, 3)

const spot = (id: PartId, x: number, y: number) => target(id, x, y)?.spot

it('should join a row in its middle, between the parts that the pointer is between', () => {
  expect(spot('continue', 100, 100)).toEqual({ row: 0, at: 0 })
  expect(spot('continue', 400, 100)).toEqual({ row: 0, at: 1 })
  expect(spot('continue', 900, 100)).toEqual({ row: 0, at: 2 })
  expect(spot('pins', 700, 400)).toEqual({ row: 1, at: 1 })
  expect(target('continue', 400, 100)?.line).toEqual({ left: 478.5, top: 0, width: 3, height: 200 })
  expect(target('continue', 900, 100)?.line?.left).toBe(973.5)
})

it('should make a new row near the top and the bottom of one, between two, and past the ends of the page', () => {
  expect(spot('pins', 400, 10)).toEqual({ row: 0 })
  expect(spot('pins', 400, -80)).toEqual({ row: 0 })
  expect(spot('pins', 400, 190)).toEqual({ row: 1 })
  expect(spot('pins', 400, 225)).toEqual({ row: 1 })
  expect(spot('reminders', 400, 2000)).toEqual({ row: 3 })
  expect(target('pins', 400, 225)?.line).toEqual({ left: 0, top: 218.5, width: 960, height: 3 })
  expect(target('reminders', 400, 2000)?.line?.top).toBe(798.5)
})

it('should go above or below a row that is full, but still change places within it', () => {
  expect(spot('reminders', 400, 670)).toEqual({ row: 2 })
  expect(spot('reminders', 400, 690)).toEqual({ row: 3 })
  expect(spot('projects', 100, 680)).toEqual({ row: 2, at: 0 })
})

it('should go by what is above and below where a narrow page has the parts of a row below each other', () => {
  const stacked = (y: number) =>
    targetAt(
      'pins',
      [['reminders', 'workspaces']],
      (id) => ({ left: 0, top: id === 'reminders' ? 0 : 240, width: 400, height: 200 }),
      { row: 40, column: 30 },
      { x: 200, y },
      3
    )

  expect(stacked(60)?.spot).toEqual({ row: 0, at: 0 })
  expect(stacked(220)).toEqual({ spot: { row: 0, at: 1 }, line: { left: 0, top: 218.5, width: 400, height: 3 } })
  expect(stacked(435)?.spot).toEqual({ row: 1 })
})

it('should have a place on a page with nothing on it', () => {
  expect(targetAt('pins', [], () => boxes.pins!, { row: 40, column: 30 }, { x: 5, y: 5 }, 3)?.spot).toEqual({ row: 0 })
})
