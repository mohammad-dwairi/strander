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
