import type { Root } from 'mdast'
import { toMarkdown } from 'mdast-util-to-markdown'
import type { Fragment, Node } from 'prosemirror-model'

import { isList, nodes } from '../schema'
import type { Origin } from './read'
import { block, bulletOf, isFree, isOneList, listIn, other, signAbove } from './write-block'
import { isNothing, options } from './write-words'

const isSame = (one?: Node, other?: Node) => one === other || (!!one && !!other && one.eq(other))

/** A block that was written, with what it was read from when it is written as it was. */
interface Written {
  readonly node: Node
  readonly text: string
  readonly origin?: Origin
}

/** Whether a block stands behind the one that it stood behind when it was read. */
const doesFollow = (node: Node, before?: Written) => !!before?.origin && isSame(before.origin.next, node)

/** The sign of the list before, when a list with the same sign would become one with it. */
const signBefore = (node: Node, before?: Written) =>
  isOneList(before?.node, node) ? bulletOf(listIn(before!.text)) : undefined

/** Whether a block can be written as it was read, between those that stand beside it by now. */
const canStay = (node: Node, origin: Origin, before?: Written, next?: Node) => {
  const follows = doesFollow(node, before)
  const isBetweenTheSame = (follows || !before) && (!next || isSame(origin.next, next))
  if (!isBetweenTheSame && !isFree(node, origin)) {
    return false
  }
  const sign = signBefore(node, before)
  return follows || !sign || bulletOf(origin.source) !== sign
}

/**
 * Writes what is in the editor as Markdown. A block that nobody changed is written as it was, and a new one always in
 * the same signs.
 */
export const createWriter = (origins: ReadonlyMap<Node, Origin>) => {
  const read = [...origins]
  const known = new WeakMap<Node, Origin | 'new'>()
  const made = new WeakMap<Node, { signs: string; text: string }>()

  /** What a block was read from, also one that was changed and is again as it was. */
  const originOf = (node: Node) => {
    let origin = known.get(node)
    if (!origin) {
      origin = origins.get(node) ?? read.find(([one]) => one.eq(node))?.[1] ?? 'new'
      known.set(node, origin)
    }
    return origin === 'new' ? undefined : origin
  }

  const make = (node: Node, before?: string, after?: string) => {
    const bullet = other(['-', '*', '+'], [before, after])
    const bulletOrdered = other(['.', ')'], [before, after])
    const signs = bullet + bulletOrdered
    const last = made.get(node)
    if (last?.signs === signs) {
      return last.text
    }
    const sign = signAbove(node)
    const root: Root = {
      type: 'root',
      children: [...(sign ? [{ type: 'html', value: sign } as const] : []), block(node)]
    }
    const bulletOther = bullet === '+' ? '-' : '+'
    const text = toMarkdown(root, {
      ...options,
      bullet,
      bulletOther,
      bulletOrdered
    }).trimEnd()
    made.set(node, { signs, text })
    return text
  }

  return (doc: Node): string => {
    const blocks = doc.content.content.filter((node) => !isNothing(node))
    let written = ''
    let before: Written | undefined
    blocks.forEach((node, place) => {
      const next = blocks[place + 1]
      const read = originOf(node)
      const origin = read && canStay(node, read, before, next) ? read : undefined
      const nextOrigin = next && isList(next) ? originOf(next) : undefined
      const text = origin ? origin.source : make(node, signBefore(node, before), bulletOf(nextOrigin?.source))
      if (before) {
        written += (origin && doesFollow(node, before) && before.origin!.gap) || '\n\n'
      }
      written += text
      before = { node, text, origin }
    })
    return written
  }
}

/** A part of a text as Markdown, for the clipboard. */
export const writeBlocks = (content: Fragment) => createWriter(new Map())(nodes.doc.create(null, content))
