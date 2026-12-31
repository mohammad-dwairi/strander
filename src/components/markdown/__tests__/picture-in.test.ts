import { expect, it } from 'vitest'

import { pictureIn } from '../picture-in'
import { readTree } from '../tree/tree'
import { wordsOf } from '../words-of'

const said = (text: string) => {
  const { words, picture } = pictureIn(readTree(text, 'a', 'here'))
  const all = (tree?: typeof words) => tree?.children.map(wordsOf).join(' ').replace(/\s+/g, ' ').trim()
  return [all(words), all(picture)]
}

it('should part a text into its first drawing and all else that it says', () => {
  const flow = '```mermaid\nflowchart LR\n  A --> B\n```'
  expect(said(`One press.\n\n${flow}\n\nThen more.\n\n${flow}`)).toEqual([
    'One press. Then more. flowchart LR A --> B',
    'flowchart LR A --> B'
  ])
  const canvas = '[The flow](strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e12)'
  expect(said(`One press.\n\n${canvas}`)).toEqual(['One press.', 'The flow'])
})

it('should take code and a link in a sentence for no drawing', () => {
  const text = 'See [the flow](strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e12).\n\n```ts\nconst a = 1\n```'
  expect(said(text)[1]).toBeUndefined()
})
