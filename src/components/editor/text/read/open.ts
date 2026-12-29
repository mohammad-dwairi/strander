import type { Root } from 'mdast'
import type { Node } from 'prosemirror-model'

import { type Part, partsOf } from '@components/markdown'
import { nodes } from '../../schema'
import { blockReader, type ReadOptions } from './blocks'
import { NoPlace, sourceOf } from './source'

/** Where a block came from, so that one that nobody changed is written back sign for sign. */
export interface Origin {
  readonly source: string
  /** What stood between it and the block after it. */
  readonly gap: string
  readonly next?: Node
}

export interface Opened {
  readonly doc: Node
  /** The blocks at the top, by what they are read into. */
  readonly origins: ReadonlyMap<Node, Origin>
  /** The addresses that links and images anywhere in the text can name. */
  readonly definitions: string
}

/** Reads what the parser of Strander's Markdown made of a text into what the editor shows. */
export const open = (text: string, root: Root, options: ReadOptions): Opened => {
  const source = sourceOf(text)
  const { end, written, startOfLines } = source
  const { readPart, keep } = blockReader(source, options)

  const parts = partsOf(root, text).flatMap((part): readonly Part[] =>
    // Nothing is drawn as what it leads to there, so the comment is a block of its own, which stays.
    part.as && !options.hasLive ? [{ node: part.comment! }, { node: part.node }] : [part]
  )
  const top = parts.map((part) => {
    const { node, comment } = part
    const first = comment ?? node
    const source = text.slice(startOfLines(first), end(node))
    try {
      return { first, node, source, read: readPart(part) }
    } catch (error) {
      if (!(error instanceof NoPlace)) {
        throw error
      }
      return { first, node, source, read: keep(node, source) }
    }
  })
  const origins = new Map(
    top.map(({ node, source, read }, place): [Node, Origin] => {
      const next = top[place + 1]
      const gap = next ? text.slice(end(node), startOfLines(next.first)) : ''
      return [read, { source, gap, next: next?.read }]
    })
  )
  const definitions = root.children
    .filter(({ type }) => type === 'definition')
    .map(written)
    .join('\n\n')
  const read = top.map(({ read }) => read)
  return {
    doc: nodes.doc.create(null, read.length > 0 ? read : nodes.paragraph.create()),
    origins,
    definitions
  }
}
