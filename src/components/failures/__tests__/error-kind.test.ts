import { describe, expect, it } from 'vitest'

import { errorKind } from '../error-kind'

const failure = (message: string, stack: string) => Object.assign(new RangeError(message), { stack })

describe('what the log gets of an error', () => {
  it.each([
    ['WebKit', 'nodeAt@tauri://localhost/assets/index-a_B1.js:12:345\nw@tauri://localhost/assets/index-a_B1.js:9:8'],
    [
      'Chromium',
      'RangeError: Secret\n    at nodeAt (http://tauri.localhost/assets/index-a_B1.js:12:345)\n    at w (http://tauri.localhost/assets/index-a_B1.js:9:8)'
    ]
  ])('should be its kind and its places in the code of Strander, as %s has them', (_, stack) => {
    expect(errorKind(failure('Secret', stack))).toBe('RangeError at index-a_B1.js:12:345, index-a_B1.js:9:8')
  })

  it('should never be its message, also when that looks like a place', () => {
    const message = 'My /assets/plans.js:1:2'

    expect(errorKind(failure(message, `RangeError: ${message}\n    at a (native)`))).toBe('RangeError')
    expect(errorKind('My words')).toBe('string')
  })
})
