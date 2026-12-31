import { describe, expect, it } from 'vitest'

import type { ShownLine } from '@components/code'
import type { TourCode } from '@ipc/types/tour-code'
import { aimedAt, pickedLines } from '../picked'

const [WAS, NOW] = ['a'.repeat(40), 'b'.repeat(40)]

const own: TourCode = { file: 'shop/pay.ts', lines: { from: 1, to: 9 }, commit: WAS, side: null }

const picked = (file: string, commit: string | null): TourCode => ({
  file,
  lines: { from: 4, to: 6 },
  commit,
  side: null
})

describe('the address of picked lines', () => {
  it('should name no commit that the step says already', () => {
    expect(aimedAt(picked('shop/pay.ts', WAS), own)).toMatchObject({
      href: 'strander://code/shop/pay.ts#L4-L6',
      isLoose: false
    })
  })

  it('should name another one, and that of another file', () => {
    expect(aimedAt(picked('shop/pay.ts', NOW), own).href).toBe(`strander://code/shop/pay.ts?at=${NOW}#L4-L6`)
    expect(aimedAt(picked('shop/card.ts', WAS), own).href).toBe(`strander://code/shop/card.ts?at=${WAS}#L4-L6`)
    expect(aimedAt(picked('shop/card.ts', WAS), null).href).toBe(`strander://code/shop/card.ts?at=${WAS}#L4-L6`)
  })

  it('should let the step go of its commit for lines that are in none', () => {
    const { href, isLoose, pinned } = aimedAt(picked('shop/pay.ts', null), own)

    expect([href, isLoose]).toEqual(['strander://code/shop/pay.ts#L4-L6', true])
    expect(pinned?.('strander://code/shop/pay.ts#L2')).toBe(`strander://code/shop/pay.ts?at=${WAS}#L2`)
    expect(pinned?.('https://example.com')).toBe('https://example.com')
    // Those of another file never were counted in it.
    expect(aimedAt(picked('shop/card.ts', null), own).isLoose).toBe(false)
  })
})

describe('the lines of a pull request', () => {
  const shown: ShownLine[] = [
    { text: 'same', number: 1, was: 1 },
    { text: 'old', was: 2, change: 'removed' },
    { text: 'older', was: 3, change: 'removed' },
    { text: 'new', number: 2, change: 'added' }
  ]

  it('should be on the side after it, but for what was taken out alone', () => {
    expect(pickedLines(shown, { from: 2, to: 4 }, true)).toEqual({ lines: { from: 2, to: 2 }, side: 'after' })
    expect(pickedLines(shown, { from: 2, to: 3 }, true)).toEqual({ lines: { from: 2, to: 3 }, side: 'before' })
  })

  it('should stay on a side that is given, or be none', () => {
    expect(pickedLines(shown, { from: 1, to: 3 }, true, 'before')?.lines).toEqual({ from: 1, to: 3 })
    expect(pickedLines(shown, { from: 2, to: 3 }, true, 'after')).toBeUndefined()
  })

  it('should have no side in a tour of the code', () => {
    expect(pickedLines([{ text: 'a', number: 7 }], { from: 1, to: 1 }, false)).toEqual({
      lines: { from: 7, to: 7 },
      side: null
    })
  })
})
