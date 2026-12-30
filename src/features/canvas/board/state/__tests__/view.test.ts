import { describe, expect, it } from 'vitest'

import { viewOf } from '../view'

describe('the view that shows all of a board', () => {
  it('should keep it in the middle, at its own size at most', () => {
    expect(viewOf({ x: 0, y: 0, width: 200, height: 100 }, 1000, 600)).toEqual({ x: 400, y: 250, scale: 1 })
  })

  it('should keep it off the bars, also where these are one over the other', () => {
    const box = { x: 0, y: 0, width: 400, height: 2000 }
    const lower = (width: number) => {
      const { y, scale } = viewOf(box, width, 600)
      return y + box.height * scale
    }

    expect(lower(1000)).toBeCloseTo(600 - 64)
    expect(lower(600)).toBeCloseTo(600 - 64 - 44)
  })
})
