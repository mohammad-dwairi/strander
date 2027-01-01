import { presentableDiff } from '@codemirror/merge'
import type { Element, ElementContent, Text } from 'hast'

import { wordsOf } from '../words-of'
import { isWhole, partsIn } from './parts'

export type Mark = 'added' | 'removed'

/** What holds words that are in one of the two texts alone. Both tags say so to assistive technology. */
const tags = { added: 'ins', removed: 'del' } as const

const marked = (value: string, mark: Mark): Element => ({
  type: 'element',
  tagName: tags[mark],
  properties: { dataChange: mark },
  children: [{ type: 'text', value }]
})

const text = (value: string): Text => ({ type: 'text', value })

/** The mark that an element is, or nothing for what both texts have. */
export const markOf = (node: ElementContent) =>
  node.type === 'element' ? (node.properties.dataChange as Mark | undefined) : undefined

/** Marks all of something, which the other text is without. */
export const markAll = (node: ElementContent, mark: Mark): ElementContent => {
  if (node.type === 'text') {
    return node.value.trim() ? marked(node.value, mark) : node
  }
  if (node.type !== 'element' || node.tagName === 'input') {
    return node
  }
  if (isWhole(node)) {
    return { type: 'element', tagName: 'div', properties: { dataChange: mark }, children: [node] }
  }
  return { ...node, children: node.children.map((child) => markAll(child, mark)) }
}

/**
 * The words of `after` with what was added to them marked, and with the words of `before` that are gone where they stood. Nothing
 * when the words are the same and something else about them changed, such as the address of a link.
 */
export const markWords = (before: Element, after: Element): ElementContent[] | undefined => {
  const [was, is] = [wordsOf(before), wordsOf(after)]
  if (was === is) {
    return undefined
  }
  const changes = presentableDiff(was, is)
  const gone = changes.map(({ fromA, toA }) => was.slice(fromA, toA))
  let [at, next] = [0, 0]
  const cut = (value: string): ElementContent[] => {
    const from = at
    const to = (at += value.length)
    const pieces: ElementContent[] = []
    let done = from
    const until = (end: number, mark?: Mark) => {
      if (end > done) {
        const piece = value.slice(done - from, end - from)
        pieces.push(mark ? marked(piece, mark) : text(piece))
        done = end
      }
    }
    for (; next < changes.length && changes[next].fromB <= to; next += 1) {
      const { fromB, toB } = changes[next]
      until(Math.max(fromB, from))
      if (gone[next]) {
        pieces.push(marked(gone[next], 'removed'))
        gone[next] = ''
      }
      until(Math.min(toB, to), 'added')
      // The rest of it is in the next piece of the text.
      if (toB > to) {
        break
      }
    }
    until(to)
    return pieces
  }
  const draw = (node: ElementContent): ElementContent[] =>
    node.type === 'text'
      ? cut(node.value)
      : node.type === 'element' && !isWhole(node)
        ? [{ ...node, children: node.children.flatMap(draw) }]
        : [node]
  const words = after.children.flatMap(draw)
  return [...words, ...gone.filter(Boolean).map((rest) => marked(rest, 'removed'))]
}

/** A part as one of the two texts has it: without the words of the other one, and without what has nothing else in it. */
export const without = (node: ElementContent, mark: Mark): ElementContent[] => {
  if (node.type !== 'element') {
    return [node]
  }
  if (markOf(node) === mark) {
    return []
  }
  const children = node.children.flatMap((child) => without(child, mark))
  const isEmptied = children.length < node.children.length && partsIn(children).length === 0
  return isEmptied && !isCell(node) ? [] : [{ ...node, children }]
}

/** A cell stays when it is emptied, so that those beside it keep their places. */
const isCell = ({ tagName }: Element) => tagName === 'td' || tagName === 'th'
