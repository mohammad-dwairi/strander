import type { Element } from 'hast'

/** The elements that can stand in the words that a person presses. Any other can take a press itself. */
const inWords = new Set([
  'br',
  'code',
  'del',
  'em',
  'ins',
  'kbd',
  'mark',
  'q',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'wbr'
])

/** Whether all that stands in a link is words, and there are some, so that they can be what is pressed. */
export const isPressable = (link: Element, words: string): boolean =>
  words.trim() !== '' && link.children.every((child) => isWords(child))

const isWords = (node: Element['children'][number]): boolean =>
  node.type !== 'element' || (inWords.has(node.tagName) && node.children.every(isWords))
