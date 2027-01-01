import type { Element, ElementContent, Root } from 'hast'

import { markAll, markWords } from './marks'
import { type Pair, pairsOf } from './pairs'
import { childrenOf, isWhole, keyOf, partsIn, WORDS } from './parts'

/** What one block of a text became. */
export interface ComparedBlock {
  readonly isChanged: boolean
  /** The block with the marks of what was added and what was removed. What was replaced is there twice. */
  readonly nodes: readonly ElementContent[]
}

export interface Comparison {
  readonly blocks: readonly ComparedBlock[]
  /** How many changes there are. What was added or removed in one go is one. */
  readonly changes: number
}

/**
 * Parts that belong to each other by their places, however little they have in common: the cells of a row, and what is alone in
 * both blocks.
 */
const inPlaces = (before: readonly Element[], after: readonly Element[], tag: string): readonly Pair[] | undefined => {
  const isOne = before.length === 1 && after.length === 1 && before[0].tagName === after[0].tagName
  return isOne || (tag === 'tr' && before.length === after.length)
    ? after.map((after, at): Pair => {
        const was = before[at]
        return keyOf(was) === keyOf(after) ? { is: 'same', after } : { is: 'changed', before: was, after }
      })
    : undefined
}

/**
 * Compares two texts that were read, block by block and word by word in those that were changed. So a list with one more step has
 * one change, and a sentence with another word too.
 */
export const compareTrees = (before: Root, after: Root): Comparison => {
  let changes = 0
  let wasAlone = false

  const replaced = (before: Element, after: Element) => {
    changes += 1
    return [markAll(before, 'removed'), markAll(after, 'added')] as Element[]
  }

  const draw = (pair: Pair): Element[] => {
    const isAlone = pair.is === 'added' || pair.is === 'removed'
    if (isAlone && !wasAlone) {
      changes += 1
    }
    wasAlone = isAlone
    switch (pair.is) {
      case 'same':
        return [pair.after]
      case 'added':
        return [markAll(pair.after, 'added') as Element]
      case 'removed':
        return [markAll(pair.before, 'removed') as Element]
      case 'changed': {
        const drawn = drawChanged(pair.before, pair.after)
        wasAlone = false
        return drawn
      }
    }
  }

  const drawChanged = (before: Element, after: Element): Element[] => {
    if (isWhole(after)) {
      return replaced(before, after)
    }
    if (after.tagName === WORDS) {
      const words = markWords(before, after)
      if (!words) {
        return replaced(before, after)
      }
      changes += 1
      return [{ ...after, children: words }]
    }
    const [was, is] = [partsIn(before.children), partsIn(after.children)]
    const pairs = inPlaces(was, is, after.tagName) ?? pairsOf(was, is)
    // Something about the block itself is another, such as the number that a list begins with.
    if (pairs.every(({ is }) => is === 'same')) {
      return replaced(before, after)
    }
    wasAlone = false
    return [{ ...after, children: childrenOf(pairs.flatMap(draw)) }]
  }

  const blocks = pairsOf(partsIn(before.children), partsIn(after.children)).map((pair) => ({
    isChanged: pair.is !== 'same',
    nodes: childrenOf(draw(pair))
  }))
  return { blocks, changes }
}
