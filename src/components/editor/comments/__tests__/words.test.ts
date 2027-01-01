import { describe, expect, it } from 'vitest'

import { schema } from '../../schema'
import { findWords, flatten, wordsBetween } from '../words'

const paragraphs = (...texts: readonly string[]) =>
  schema.node(
    'doc',
    null,
    texts.map((text) => schema.node('paragraph', null, text ? [schema.text(text)] : []))
  )

/** The words that are found in a text, with where they start. */
const found = (said: string, before: string, after: string, ...texts: readonly string[]) => {
  const doc = paragraphs(...texts)
  const place = findWords(flatten(doc), { said, before, after })
  return place && [place.from, doc.textBetween(place.from, place.to, '\n')]
}

describe('wordsBetween', () => {
  it('should give the words that are selected, with what stands around them', () => {
    expect(wordsBetween(paragraphs('One two three'), 5, 8)).toEqual({ said: 'two', before: 'One', after: 'three' })
  })

  it('should give words of several blocks with a line for each', () => {
    expect(wordsBetween(paragraphs('One', 'two'), 1, 9)).toEqual({ said: 'One\ntwo', before: '', after: '' })
  })

  it('should give nothing for a place without words', () => {
    expect(wordsBetween(paragraphs('One', ''), 4, 6)).toBeUndefined()
  })
})

describe('findWords', () => {
  it('should find the ones with the same words around them', () => {
    expect(found('fast', 'The bank is', 'today', 'It is fast.', 'The bank is fast today')).toEqual([26, 'fast'])
    expect(found('fast', 'It is', '', 'It is fast.', 'The bank is fast today')).toEqual([7, 'fast'])
  })

  it('should find words although all around them is new', () => {
    expect(found('fast', 'The bank is', 'today', 'So fast')).toEqual([4, 'fast'])
  })

  it('should find nothing once the words are gone', () => {
    expect(found('fast', 'It is', '', 'It is slow.')).toBeUndefined()
  })
})
