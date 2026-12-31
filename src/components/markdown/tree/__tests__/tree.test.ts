import { describe, expect, it } from 'vitest'

import { readTree } from '../tree'

describe('readTree', () => {
  it.each([
    ['quotations in quotations', '>'.repeat(200)],
    ['lists in lists', `${'1. '.repeat(200)}a`],
    [
      'a table that is filled up to more cells than it has characters',
      `${'|a'.repeat(250)}\n${'|-'.repeat(250)}\n${'a\n'.repeat(400)}`
    ]
  ])('should refuse %s', (_, text) => {
    expect(() => readTree(text, '')).toThrow(RangeError)
  })

  it('should cut the long words of code and of a table that is drawn, so that they are not laid out whole', () => {
    const word = 'e\u0301'.repeat(8_000)
    const text = `\`\`\`js\n${word}\n\`\`\`\n\n<!-- chart: bars -->\n| a | b |\n| - | - |\n| ${word} | 1 |`
    const tree = JSON.stringify(readTree(text, ''))

    expect(tree).not.toContain('dataWords')
    expect(tree).not.toContain('e\u0301'.repeat(1_100))
  })

  it.each([
    ['twenty lists in lists', `${'- '.repeat(20)}a`],
    ['a full table', `${'| a word '.repeat(10)}\n${'| - '.repeat(10)}\n${`${'| a word '.repeat(10)}\n`.repeat(200)}`]
  ])('should read %s', (_, text) => {
    expect(readTree(text, '').children).not.toHaveLength(0)
  })
})
