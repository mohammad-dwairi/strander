import type { RootContent } from 'hast'

/** What the pieces of text in a node say. */
export const wordsOf = (node: RootContent): string =>
  node.type === 'element' ? node.children.map(wordsOf).join('') : node.type === 'text' ? node.value : ''
