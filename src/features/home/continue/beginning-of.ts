import type { Nodes } from 'mdast'

import { readSyntax } from '@components/markdown'

/** As much of a text as is read for its first words, and as many of them as a card can show. */
const READ = 1500

const MOST = 320

/** What a paragraph says without its signs. A note in the text for who writes it is no part of that. */
const wordsOf = (node: Nodes): string => {
  if (node.type === 'text' || node.type === 'inlineCode') {
    return node.value
  }
  if (node.type === 'break') {
    return ' '
  }
  return 'children' in node ? node.children.map(wordsOf).join('') : ''
}

/** The paragraphs of a text in order, also those of its lists and quotes. Headings, tables and code are passed over. */
const paragraphsOf = (node: Nodes): readonly string[] => {
  if (node.type === 'paragraph') {
    // The first line of a box says which kind of box it is.
    return [wordsOf(node).replace(/^\[![\w-]+\]\s*/, '')]
  }
  const isPassed = node.type === 'heading' || node.type === 'table' || !('children' in node)
  return isPassed ? [] : node.children.flatMap(paragraphsOf)
}

/** The first words of the text of a document, or nothing when it has none. */
export const beginningOf = (text: string) => {
  try {
    const words = paragraphsOf(readSyntax(text.slice(0, READ)))
    return words.join(' ').replace(/\s+/g, ' ').trim().slice(0, MOST)
  } catch {
    // A text that is too much to draw has its picture alone.
    return ''
  }
}
