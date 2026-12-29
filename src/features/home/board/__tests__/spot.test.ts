import { expect, it } from 'vitest'

import type { PlacedPart } from '@records/workspace'
import { boxOf, nearestSpot } from '../spot'

const parts: readonly PlacedPart[] = [
  { id: 'reminders', size: 'medium' },
  { id: 'workspaces', size: 'small' },
  { id: 'continue', size: 'large' },
  { id: 'activity', size: 'small' }
]

const rows = { width: 960, columns: 3, columnGap: 30, rowGap: 40 }

const heightOf = (id: string) => (id === 'continue' ? 300 : 200)

const boxFor = (id: string, columns = 3) => boxOf(id, parts, heightOf, { ...rows, columns })

it('should stand in rows of three columns, and below each other in one', () => {
  expect(boxFor('reminders')).toEqual({ x: 0, y: 0, width: 630, height: 200 })
  expect(boxFor('workspaces')).toEqual({ x: 660, y: 0, width: 300, height: 200 })
  expect(boxFor('continue')).toEqual({ x: 0, y: 240, width: 960, height: 300 })
  expect(boxFor('activity')).toEqual({ x: 0, y: 580, width: 300, height: 200 })
  expect(boxFor('workspaces', 1)).toEqual({ x: 0, y: 240, width: 960, height: 200 })
})

it('should take the place that is nearest to the pointer, however large the part is', () => {
  const spot = (id: string, x: number, y: number) => nearestSpot(id, parts, heightOf, rows, { x, y })

  expect(spot('activity', 100, 100)).toBe(0)
  expect(spot('workspaces', 100, 100)).toBe(0)
  expect(spot('continue', 480, 20)).toBe(0)
  expect(spot('reminders', 700, 900)).toBe(3)
  // Where it is already.
  expect(spot('activity', 150, 700)).toBe(3)
})

it('should stay where it is once it moved there, so that nothing jumps to and fro', () => {
  for (const { id } of parts) {
    for (let y = 0; y < 900; y += 45) {
      for (let x = 0; x < 960; x += 60) {
        const at = { x, y }
        const spot = nearestSpot(id, parts, heightOf, rows, at)
        const moved = parts
          .filter((part) => part.id !== id)
          .toSpliced(
            spot,
            0,
            parts.find((part) => part.id === id)!
          )
        expect(nearestSpot(id, moved, heightOf, rows, at)).toBe(spot)
      }
    }
  }
})
