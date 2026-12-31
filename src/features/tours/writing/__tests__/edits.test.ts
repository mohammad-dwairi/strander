import { expect, it } from 'vitest'

import type { Tour } from '@ipc/types/tour'
import type { TourCode } from '@ipc/types/tour-code'
import { withCode, withMoved, withNew, without } from '../edits'

const [WAS, NOW] = ['a'.repeat(40), 'b'.repeat(40)]

const tour: Tour = {
  text: '',
  pull: null,
  steps: ['one', 'two', 'three', 'four'].map((title) => ({ title, text: '', code: null }))
}

const titles = ({ steps }: Tour) => steps.map(({ title }) => title).join(' ')

const code: TourCode = { file: 'shop/pay.ts', lines: { from: 2, to: 3 }, commit: WAS, side: null }

it.each([
  [1, 3, 'two one three four'],
  [1, 5, 'two three four one'],
  [4, 1, 'four one two three'],
  [3, 2, 'one three two four']
])('should put step %i before what is at %i', (step, before, order) => {
  expect(titles(withMoved(step, before)(tour))).toBe(order)
})

it('should put a new step behind another one and take one out', () => {
  expect(titles(withNew(1)(tour))).toBe('one  two three four')
  expect(titles(without(2)(tour))).toBe('one three four')
})

it('should keep the links right that were counted in the commit that a step had', () => {
  const text = 'It [starts](strander://code/shop/pay.ts#L2).'
  const step = { title: 'one', text, code }
  const pinned = `It [starts](strander://code/shop/pay.ts?at=${WAS}#L2).`

  expect(withCode({ ...code, lines: { from: 5, to: 6 } })(step).text).toBe(text)
  expect(withCode({ ...code, commit: NOW })(step).text).toBe(pinned)
  expect(withCode({ ...code, commit: null })(step).text).toBe(pinned)
  expect(withCode({ ...code, file: 'shop/card.ts' })(step).text).toBe(pinned)
  expect(withCode(null)(step).text).toBe(pinned)
  // In no commit they are counted in the file as it is, and stay so.
  expect(withCode({ ...code, commit: NOW })({ ...step, code: { ...code, commit: null } }).text).toBe(text)
})
