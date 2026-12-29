import type { BlockContent, Blockquote, Link, List, ListItem, Paragraph, PhrasingContent, RootContent } from 'mdast'
import type { Node } from 'prosemirror-model'

import type { WebForm } from '@components/links'
import { ANSWER, commentOf, SCREEN_BREAK, type TableLook, WALKTHROUGH, webComment } from '@components/markdown'
import { isList, nodes } from '../schema'
import type { Origin } from './read'
import { inline, isNothing, paragraph } from './write-words'

const blocksOf = (node: Node) =>
  node.content.content.filter((child) => !isNothing(child)).map((child) => block(child) as BlockContent)

const item = (node: Node): ListItem => {
  const isDone = node.attrs.isDone as boolean | null
  const children = blocksOf(node)
  const isTask = isDone !== null
  // The sign of a task stands before words, so one without any gets it as its words.
  if (isTask && children[0]?.type !== 'paragraph') {
    const sign: PhrasingContent = {
      type: 'html',
      value: isDone ? '[x]' : '[ ]'
    }
    children.unshift({ type: 'paragraph', children: [sign] })
    return { type: 'listItem', spread: false, children }
  }
  return { type: 'listItem', checked: isDone, spread: false, children }
}

/** A note as the quote that it is elsewhere, with its kind and its title in the first line. */
const note = ({ attrs, content }: Node): Blockquote => {
  const [title, ...others] = content.content
  const [first, ...rest] = others.filter((child) => !isNothing(child))
  const words = inline(title)
  const isLine = first?.type === nodes.paragraph
  const sign = `[!${(attrs.kind as string).toUpperCase()}]${attrs.fold as string}`
  const line: Paragraph = {
    type: 'paragraph',
    children: [
      { type: 'html', value: words.length > 0 ? `${sign} ` : sign },
      ...words,
      ...(isLine ? [{ type: 'text', value: '\n' } as const, ...inline(first)] : [])
    ]
  }
  const body = isLine || !first ? rest : [first, ...rest]
  return {
    type: 'blockquote',
    children: [line, ...body.map((child) => block(child) as BlockContent)]
  }
}

/** A step as the item that it is elsewhere, with its title in a bold line. */
const step = ({ content }: Node): ListItem => {
  const signed = (child: Node) => {
    const sign = child.type === nodes.live ? signAbove(child) : undefined
    return [...(sign ? [{ type: 'html', value: sign } as const] : []), block(child) as BlockContent]
  }
  const [title, ...body] = content.content
  const words = inline(title)
  const line: Paragraph = {
    type: 'paragraph',
    children: [{ type: 'strong', children: words }]
  }
  return {
    type: 'listItem',
    spread: true,
    children: [...(words.length > 0 ? [line] : []), ...body.filter((child) => !isNothing(child)).flatMap(signed)]
  }
}

const answer = ({ content }: Node): Blockquote => {
  const [question, ...body] = content.content
  const words = inline(question)
  const line: Paragraph = {
    type: 'paragraph',
    children: [{ type: 'strong', children: words }]
  }
  return {
    type: 'blockquote',
    children: [
      ...(words.length > 0 ? [line] : []),
      ...body.filter((child) => !isNothing(child)).map((child) => block(child) as BlockContent)
    ]
  }
}

export const block = (node: Node): RootContent => {
  const { type, attrs } = node
  switch (type) {
    case nodes.paragraph:
    case nodes.note_title:
    case nodes.question:
    case nodes.step_title:
      return paragraph(node)
    case nodes.note:
      return note(node)
    case nodes.answer:
      return answer(node)
    case nodes.walkthrough:
      return {
        type: 'list',
        ordered: true,
        spread: true,
        start: 1,
        children: node.content.content.map(step)
      }
    case nodes.heading: {
      const depth = attrs.level as 1 | 2 | 3 | 4 | 5 | 6
      return { type: 'heading', depth, children: inline(node) }
    }
    case nodes.blockquote:
      return { type: 'blockquote', children: blocksOf(node) }
    case nodes.bullet_list:
    case nodes.ordered_list: {
      const spread = attrs.isLoose as boolean
      const list: List = {
        type: 'list',
        ordered: type === nodes.ordered_list,
        spread,
        children: node.content.content.map(item)
      }
      return list.ordered ? { ...list, start: attrs.start as number } : list
    }
    case nodes.code_block:
      return {
        type: 'code',
        lang: attrs.language as string | null,
        meta: attrs.meta as string | null,
        value: node.textContent
      }
    case nodes.table:
      return {
        type: 'table',
        align: node.child(0).children.map(({ attrs }) => attrs.align as null),
        children: node.children.map((row) => ({
          type: 'tableRow',
          children: row.children.map((cell) => ({
            type: 'tableCell',
            children: inline(cell)
          }))
        }))
      }
    case nodes.rule:
      return { type: 'thematicBreak' }
    case nodes.live: {
      const { href, words, title } = attrs as Record<string, string>
      const text: PhrasingContent = { type: 'text', value: words }
      const link: Link = { type: 'link', url: href, title, children: [text] }
      return { type: 'paragraph', children: [link] }
    }
    case nodes.screen_break:
      return { type: 'html', value: SCREEN_BREAK }
    default:
      return { type: 'html', value: node.textContent }
  }
}

/** The comment above a block that says what it is. */
export const signAbove = ({ type, attrs }: Node) => {
  if (type === nodes.answer) {
    return ANSWER
  }
  if (type === nodes.walkthrough) {
    return WALKTHROUGH
  }
  if (type === nodes.live) {
    return attrs.as ? webComment(attrs.as as WebForm) : undefined
  }
  return attrs.look ? commentOf(attrs.look as TableLook) : undefined
}

const signOf = (list: string) => /^\s*(?:([-*+])|\d+([.)]))/.exec(list)

export const bulletOf = (list?: string) => (list === undefined ? undefined : (signOf(list)?.[1] ?? signOf(list)?.[2]))

/** Whether two blocks would be one list, if both had the same signs. A walkthrough has its comment before it. */
export const isOneList = (one: Node | undefined, other: Node) =>
  isList(other) && (one?.type === other.type || (one?.type === nodes.walkthrough && other.type === nodes.ordered_list))

/** The text of a walkthrough without the comment above it. */
export const listIn = (text: string) => text.replace(/^\s*<!--.*?-->\s*/s, '')

/** Two lists that follow each other are two only when each has a sign of its own. */
export const other = <Sign extends string>(signs: readonly Sign[], taken: readonly (string | undefined)[]) =>
  signs.find((sign) => !taken.includes(sign)) ?? signs[0]

/**
 * Whether a block says the same wherever it stands. Code without a fence would become a part of a list before it, and a
 * fence that is not closed takes in what comes after it.
 */
export const isFree = (node: Node, { source }: Origin) => {
  if (node.type !== nodes.code_block) {
    return true
  }
  const fence = /^ {0,3}(`{3,}|~{3,})/.exec(source)?.[1]
  const last = source.slice(source.lastIndexOf('\n') + 1).trim()
  return (
    fence !== undefined && source.includes('\n') && last.length >= fence.length && last === fence[0].repeat(last.length)
  )
}
