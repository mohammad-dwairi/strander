import { describe, expect, it } from 'vitest'

import { noteOfWeb, ownWords, typedAddress } from '../web-address'

describe('what is told of a link of the web', () => {
  it.each([
    ['Raft', 'https://www.web.invalid/a', ' (web.invalid)'],
    ['https://bank.invalid/', 'https://web.invalid/', ' (web.invalid)'],
    ['bücher', 'https://bücher.invalid/', ' (xn--bcher-kva.invalid)'],
    ['web.invalid:8080', 'http://web.invalid:8081/', ' (web.invalid:8081)'],
    ['https://web.invalid/a', 'https://web.invalid/a', ''],
    ['web.invalid', 'https://web.invalid/', '']
  ])('should be the site when the words %s do not say it', (words, address, note) => {
    expect(noteOfWeb(words, new URL(address).href)).toBe(note)
  })

  it('should have words of its own only when they are not its address', () => {
    expect(ownWords('Raft', 'https://web.invalid/a')).toBe('Raft')
    expect(ownWords('https://web.invalid/a', 'https://web.invalid/a')).toBeUndefined()
    expect(ownWords('', 'https://web.invalid/a')).toBeUndefined()
  })
})

describe('an address that a person typed', () => {
  it.each([
    ['https://web.invalid/a?b#c', 'https://web.invalid/a?b#c'],
    ['web.invalid/a', 'https://web.invalid/a'],
    ['www.web.invalid', 'https://www.web.invalid']
  ])('should be read of %s', (typed, address) => {
    expect(typedAddress(typed)).toBe(address)
  })

  it.each([
    '',
    'prices',
    'The end. Really',
    'and so on...',
    'javascript:alert(1.5)',
    'file:///etc/hosts.txt',
    'ada:secret@web.invalid'
  ])('should not be read of %s', (typed) => {
    expect(typedAddress(typed)).toBeUndefined()
  })
})
