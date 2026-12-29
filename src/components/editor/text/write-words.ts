import type { Paragraph, PhrasingContent, Text } from 'mdast'
import { gfmStrikethroughToMarkdown } from 'mdast-util-gfm-strikethrough'
import { gfmTableToMarkdown } from 'mdast-util-gfm-table'
import { gfmTaskListItemToMarkdown } from 'mdast-util-gfm-task-list-item'
import { defaultHandlers, type Options } from 'mdast-util-to-markdown'
import type { Fragment, Mark, Node } from 'prosemirror-model'

import { shownAs } from '@components/links'
import { ANSWER, lookIn, WALKTHROUGH, webFormIn } from '@components/markdown'
import { marks, nodes } from '../schema'

/** An address in a text that is written already, with what follows it up to the next blank. */
const addresses = /(?:https?:\/\/|www\.)[^\s<]+/gi

/** What is certainly a part of an address, and the end of a sentence after it. */
const wholeAddress = /^(https?:\/\/[\w.~:/?#@!$&'()*+,;=%-]*[\w/=&%#+-]|www\.[\w./-]*[\w/])([.,:;!?)'"]*)$/i

/**
 * Text without the signs that keep it from being read as Markdown in an address, which is read with every sign in it.
 */
const text: NonNullable<Options['handlers']>['text'] = (node: Text, parent, state, info) => {
  const safe = defaultHandlers.text(node, parent, state, info)
  // The words of a link hold no other link.
  if (parent?.type === 'link') {
    return safe
  }
  return (
    safe
      // The first letter and the last become signs beside some marks, and then the `_` beside them is one too.
      .replace(/(?<=^[\p{L}\p{N}])_|(?<!\\)_(?=[\p{L}\p{N}]$)/gu, '\\_')
      .replace(addresses, (written, at: number, all: string) => {
        const [, address, end] = wholeAddress.exec(written.replace(/\\([!-/:-@[-`{-~])/g, '$1')) ?? []
        // One that is not clear is no address at all, so that its signs are its own.
        if (!address || /&#?\w+;/.test(address + end)) {
          return written.replace(/:(?=\/\/)|(?<=www)\./gi, '\\$&')
        }
        const before = all[at - 1] ?? info.before
        const after = all[at + written.length] ?? info.after
        const isAlone = /^[\s(]?$/.test(before) && /^\s?$/.test(after)
        if (isAlone) {
          return address + end
        }
        if (/^www/i.test(address)) {
          return written.replace('.', '\\.')
        }
        // A backslash before it would take the first sign for a letter.
        const slash = /(?<!\\)(?:\\\\)*\\$/.test(all.slice(0, at)) ? '\\' : ''
        return `${slash}<${address}>${end}`
      })
  )
}

export const options: Options = {
  bulletOther: '+',
  fences: true,
  listItemIndent: 'one',
  rule: '-',
  // The comment that says what a block is stands right above it.
  join: [
    (one, other) =>
      one.type === 'html' &&
      (other.type === 'blockquote'
        ? one.value === ANSWER
        : other.type === 'list'
          ? one.value === WALKTHROUGH
          : other.type === 'paragraph'
            ? webFormIn(one.value)
            : other.type === 'table' && lookIn(one.value))
        ? 0
        : undefined
  ],
  extensions: [
    gfmStrikethroughToMarkdown(),
    // Another word in one row changes no other row.
    gfmTableToMarkdown({ tablePipeAlign: false }),
    gfmTaskListItemToMarkdown()
  ],
  handlers: { text }
}

interface Piece {
  /** Its text, or nothing for the end of a line. */
  readonly text?: string
  readonly isSoft?: boolean
  readonly marks: readonly Mark[]
}

const isBlank = ({ text }: Piece) => !text?.trim()

/** Whether it is written with its own signs around it, so that a blank in it is a part of it. */
const isWhole = ({ marks: on }: Piece) => on.some(({ type }) => type === marks.code || type === marks.literal)

/**
 * The pieces of a line, without the marks on the blanks at the edges of marked words: Markdown takes `**bold **` for no
 * mark at all.
 */
const piecesOf = (content: Fragment): readonly Piece[] => {
  const pieces: Piece[] = []
  content.forEach((node) => {
    if (!node.isText) {
      pieces.push({ isSoft: node.attrs.isSoft as boolean, marks: node.marks })
      return
    }
    const piece = { text: node.text!, marks: node.marks }
    if (isWhole(piece)) {
      pieces.push(piece)
    } else {
      for (const text of node.text!.split(/^(\s+)|(\s+)$/)) {
        if (text) {
          pieces.push({ text, marks: node.marks })
        }
      }
    }
  })
  const isEdge = (piece: Piece) => isBlank(piece) && !isWhole(piece)
  const first = pieces.findIndex((piece) => !isEdge(piece))
  const last = pieces.findLastIndex((piece) => !isEdge(piece))
  const within = pieces.slice(Math.max(0, first), last + 1)
  return within.map((piece, place) => {
    if (!isEdge(piece)) {
      return piece
    }
    const before = within.slice(0, place).findLast((other) => !isEdge(other))
    const after = within.slice(place).find((other) => !isEdge(other))
    const shared = piece.marks.filter((mark) => mark.isInSet(before!.marks) && mark.isInSet(after!.marks))
    return { ...piece, marks: shared }
  })
}

const leaf = ({ text, isSoft }: Piece, on: Mark | undefined): PhrasingContent => {
  if (text === undefined) {
    return isSoft ? { type: 'text', value: '\n' } : { type: 'break' }
  }
  if (on?.type === marks.literal) {
    return { type: 'html', value: text }
  }
  if (on) {
    return { type: 'inlineCode', value: text }
  }
  return { type: 'text', value: text }
}

/** Marked pieces as the tree that Markdown is, where the mark that goes on longest is around the others. */
const nest = (pieces: readonly Piece[]): PhrasingContent[] => {
  const out: PhrasingContent[] = []
  for (let at = 0; at < pieces.length;) {
    const piece = pieces[at]
    const inner = piece.marks.find(({ type }) => type === marks.literal || type === marks.code)
    const runs = piece.marks
      .filter((mark) => mark !== inner)
      .map((mark) => {
        const rest = pieces.slice(at)
        const length = rest.findIndex((other) => !mark.isInSet(other.marks))
        return { mark, length: length < 0 ? rest.length : length }
      })
    const longest = runs.reduce<(typeof runs)[number] | undefined>(
      (one, other) => (one && one.length >= other.length ? one : other),
      undefined
    )
    if (!longest) {
      const next = leaf(piece, inner)
      const last = out.at(-1)
      if (next.type === 'text' && last?.type === 'text') {
        last.value += next.value
      } else {
        out.push(next)
      }
      at += 1
      continue
    }
    const { mark, length } = longest
    const children = nest(
      pieces.slice(at, at + length).map((within) => ({
        ...within,
        marks: mark.removeFromSet(within.marks)
      }))
    )
    if (mark.type === marks.link) {
      out.push({
        type: 'link',
        url: mark.attrs.href as string,
        title: mark.attrs.title as string | null,
        children
      })
    } else if (mark.type === marks.strong) {
      out.push({ type: 'strong', children })
    } else if (mark.type === marks.emphasis) {
      out.push({ type: 'emphasis', children })
    } else {
      out.push({ type: 'delete', children })
    }
    at += length
  }
  return out
}

/** A paragraph. A link that is all of it says that it stays one, because it would be read as a live part. */
export const paragraph = (node: Node): Paragraph => {
  const children = inline(node)
  const [link, ...others] = children
  if (link?.type === 'link' && others.length === 0) {
    link.url = shownAs(link.url, 'link')
  }
  return { type: 'paragraph', children }
}

export const inline = (node: Node) => nest(piecesOf(node.content))

/** Whether a block says nothing, so that Markdown has no way to write it. */
export const isNothing = (node: Node): boolean => {
  const isLine = node.type === nodes.paragraph || node.type === nodes.heading
  if (isLine) {
    return piecesOf(node.content).length === 0
  }
  if (node.type === nodes.source) {
    return !node.textContent.trim()
  }
  return node.type === nodes.blockquote && node.content.content.every(isNothing)
}
