import { expect, it } from 'vitest'

import { fatesOf } from '../pair-lines'

it('should tell a line that is gone from the changed one above it', () => {
  const before = ["  get('/price', basket)", "  log('asked again')"]
  const now = ['  if (total) {', '    return', '  }', '  get(`/price/`, basket.id)']

  expect(fatesOf(before, now)).toEqual({ a: ['paired', 'alone'], b: ['alone', 'alone', 'alone', 'paired'] })
})

it('should take lines that have nothing in common for replaced ones', () => {
  // Letters alone are no likeness, in whatever script.
  expect(fatesOf(['السعر يبقى مع السلة'], ['يرسل الإيصال بعد الدفع', ''])).toEqual({
    a: ['replaced'],
    b: ['replaced', 'replaced']
  })
  expect(fatesOf(['one'], ['two three', 'four'])).toEqual({ a: ['replaced'], b: ['replaced', 'replaced'] })
})

it('should compare very long lines soon', () => {
  const words = (from: number) => Array.from({ length: 50_000 }, (_, at) => `w${from + at}`).join(' ')
  const start = performance.now()

  expect(fatesOf([words(0)], [words(20_000)])).toEqual({ a: ['paired'], b: ['paired'] })
  expect(performance.now() - start).toBeLessThan(1_000)
})
