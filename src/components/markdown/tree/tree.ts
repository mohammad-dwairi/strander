import type { Root } from 'hast'
import type { Root as Syntax } from 'mdast'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'

import { drawBoxes } from '../boxes'
import { drawGitHub, markNames } from '../github'
import { easeWords, isSlow } from '../slow-words'
import { ownAddressesIn } from './own-addresses'

/** The deepest a text may nest, in elements: the page's engine lays elements out one inside the other. */
const DEEPEST = 100

/**
 * The most elements and pieces of text that are drawn: two for each character, where people's text makes a fraction of
 * one, because a table is filled up to its widest row and a few characters make thousands of cells.
 */
const most = (text: string) => 1000 + 2 * text.length

interface Node {
  readonly type: string
  readonly children?: readonly Node[]
  /** The columns of a table, which each of its rows is filled up to. */
  readonly align?: readonly unknown[] | null
}

/** Refuses a tree that is made to be too much to draw, before the next step makes more of it. */
const limits = (most: number) => (tree: Node) => {
  let count = 0
  const open = [{ node: tree, depth: 0 }]
  for (let next = open.pop(); next; next = open.pop()) {
    const { node, depth } = next
    const { children = [], align } = node
    count += 1 + children.length * (align?.length ?? 0)
    if (depth > DEEPEST || count > most) {
      throw new RangeError('The text is too much to draw.')
    }
    for (const child of children) {
      open.push({ node: child, depth: depth + 1 })
    }
  }
}

/** Where a text is from. One of GitHub can have HTML in it that is drawn as elements of ours. */
export type From = 'here' | 'github'

/**
 * Reads Markdown into the tree of what is drawn, as react-markdown itself does with the same plugins: HTML in the text
 * is a `raw` node, which react-markdown turns into text, and which is none any more in one of GitHub. `prefix` starts the ids of the footnotes, so that two texts on
 * one screen do not share them. Throws when the text is too much to draw.
 */
export const readTree = (text: string, prefix: string, from: From = 'here'): Root => {
  const keepWithin = limits(most(text))
  let ownAddresses: ReturnType<typeof ownAddressesIn> = []
  // unified takes one plugin once, so each check is a function of its own.
  const reader = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(() => keepWithin)
    .use(() => (tree: Syntax) => void (ownAddresses = ownAddressesIn(tree)))
    .use(() => (tree: Syntax) => drawBoxes(tree, text))
    .use(remarkRehype, { allowDangerousHtml: true, clobberPrefix: prefix })
    .use(() => keepWithin)
  const tree = reader.runSync(reader.parse(text))
  tree.data = { ...tree.data, ownAddresses }
  if (from === 'github') {
    drawGitHub(tree)
    keepWithin(tree)
    markNames(tree)
  }
  easeWords(tree)
  return tree
}

/**
 * Reads Markdown into what its signs say, for the editor. Throws when the text is too much to draw, also when that is
 * for its words alone: a line cannot end inside a word that a person writes in.
 */
export const readSyntax = (text: string): Syntax => {
  if (isSlow(text)) {
    throw new RangeError('The text takes too long to lay out.')
  }
  const tree = unified().use(remarkParse).use(remarkGfm).parse(text)
  limits(most(text))(tree)
  return tree
}
