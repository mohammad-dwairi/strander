import { expect, it } from 'vitest'

import source from '../../../../src-tauri/src/commands/error.rs?raw'
import { errorWords } from '../error-words'
import { agoWords, momentWords, nearMoment, sentenceMoment } from '../moments'
import { sizeWords } from '../size-words'

it.each([
  [1, '1 byte'],
  [999, '999 bytes'],
  [82_400, '82 kB'],
  [1_250_000, '1.3 MB'],
  [100_000_000, '100 MB']
])('should say %d bytes as %s', (bytes, words) => {
  expect(sizeWords(bytes)).toBe(words)
})

it('should tell a moment by its time today and by its day before', () => {
  const now = new Date(2027, 0, 12, 18)
  const words = (...at: [number, number, number, number]) => momentWords(new Date(...at).toISOString(), now)

  expect(words(2027, 0, 12, 9)).toBe('09:00')
  expect(words(2027, 0, 3, 9)).toBe('3 January')
  expect(words(2026, 11, 26, 9)).toBe('26 December 2026')
  expect(sentenceMoment(now.toISOString(), now)).toBe('today at 18:00')
  expect(nearMoment(now.toISOString(), now)).toBe('today at 18:00')
  expect(nearMoment(new Date(2027, 0, 11, 23).toISOString(), now)).toBe('yesterday')
  expect(nearMoment(new Date(2027, 0, 3).toISOString(), now)).toBe('3 January')
  expect(sentenceMoment(new Date(2027, 0, 3).toISOString(), now)).toBe('on 3 January')
})

it('should have words of its own for every code that a person can act on', () => {
  const codes = [...source.matchAll(/"((?:workspace|project|item|records|update)\.[a-z-]+|arguments\.invalid)"/g)]
  const other = errorWords({ kind: 'internal', code: 'other', message: '' })

  expect(codes.length).toBeGreaterThan(14)
  for (const [, code] of codes) {
    expect(errorWords({ kind: 'user', code, message: '' })).not.toBe(other)
  }
  expect(
    errorWords({
      kind: 'internal',
      code: 'app.internal',
      message: '',
      details: { id: '42' }
    })
  ).toContain('42')
})

it.each([
  [-5, 'now'],
  [0, 'now'],
  [59, '59 min'],
  [60, '1 h'],
  [24 * 60, '1 d'],
  [364 * 24 * 60, '364 d'],
  [800 * 24 * 60, '2 y']
])('should tell that something was %d minutes ago as %s', (minutes, words) => {
  const now = new Date(2027, 0, 12, 18)
  expect(agoWords(new Date(now.getTime() - minutes * 60_000).toISOString(), now)).toBe(words)
})
