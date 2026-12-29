import type { List, ListItem, Node as Syntax, Paragraph, RootContent, Table } from 'mdast'
import type { Node } from 'prosemirror-model'

import {
  type Answer,
  factsIn,
  isScreenBreak,
  type Note,
  type Part,
  type Step,
  type TableLook,
  webPartsOf
} from '@components/markdown'
import { nodes, schema, taskAttrs } from '../../schema'
import { tableOf } from '../../table'
import { inlineReader } from './inline'
import { livePartOf } from './live-part'
import { NoPlace, type Source } from './source'

export interface ReadOptions {
  /** Whether each line of a paragraph stays one, as it does in a text that was never written as Markdown. */
  readonly keepsLines: boolean
  /** Whether a link that stands alone is drawn as what it leads to, when Strander has that. */
  readonly hasLive: boolean
}

const drawsNothing = ['definition', 'footnoteDefinition', 'html']

/** Reads each kind of block into what the editor shows of it. */
export const blockReader = (source: Source, { keepsLines, hasLive }: ReadOptions) => {
  const { asWritten } = source
  const inline = inlineReader(source, keepsLines)

  const item = ({ checked = null, children }: ListItem) => {
    const content = blocks(children, true)
    const [first] = content
    // A task without words is no task to Markdown.
    const blank = checked === null && first?.type === nodes.paragraph ? /^\[([ xX])\]$/.exec(first.textContent) : null
    if (blank) {
      return nodes.list_item.create(taskAttrs(blank[1] !== ' '), [nodes.paragraph.create(), ...content.slice(1)])
    }
    return nodes.list_item.create(taskAttrs(checked), content)
  }

  const table = ({ align, children }: Table, look?: TableLook) => {
    const width = children[0].children.length
    // What stands beside the last column is not drawn, and has no place here.
    if (children.some((row) => row.children.length > width)) {
      throw new NoPlace()
    }
    return tableOf(
      children.map((row) =>
        row.children.map((cell, column) =>
          nodes.table_cell.create({ align: align?.[column] ?? null }, inline(cell.children, [], true))
        )
      ),
      look
    )
  }

  const paragraph = (node: Paragraph, isInside: boolean, isInStep: boolean) => {
    const isTop = !isInside || isInStep
    const alone = hasLive && isTop ? livePartOf(node) : undefined
    return alone ?? nodes.paragraph.create(null, inline(node.children, [], isInside))
  }

  const list = ({ ordered, start, spread, children }: List) => {
    const isLoose = (spread ?? false) || children.some(({ spread }) => spread)
    const items = children.map(item)
    return ordered
      ? nodes.ordered_list.create({ isLoose, start: start ?? 1 }, items)
      : nodes.bullet_list.create({ isLoose }, items)
  }

  const block = (node: RootContent, isInside: boolean, isInStep = false): Node => {
    switch (node.type) {
      case 'paragraph':
        return paragraph(node, isInside, isInStep)
      case 'heading':
        return nodes.heading.create({ level: node.depth }, inline(node.children, [], isInside))
      case 'blockquote':
        return nodes.blockquote.create(null, blocks(node.children, true))
      case 'list':
        return list(node)
      case 'code':
        return nodes.code_block.create(
          { language: node.lang ?? null, meta: node.meta ?? null },
          node.value ? schema.text(node.value) : null
        )
      case 'table':
        return table(node)
      case 'thematicBreak':
        return nodes.rule.create()
      case 'html':
        // Within a list or a quote it is only a comment, because a screen never starts there.
        if (!isInside && isScreenBreak(node.value)) {
          return nodes.screen_break.create()
        }
        return keep(node, asWritten(node, isInside))
      default:
        return keep(node, asWritten(node, isInside))
    }
  }

  const keep = ({ type }: Syntax, source: string) =>
    nodes.source.create({ isDrawn: !drawsNothing.includes(type) }, source ? schema.text(source) : null)

  const blocks = (content: readonly RootContent[], isInside: boolean) =>
    content.length > 0 ? content.map((node) => block(node, isInside)) : [nodes.paragraph.create()]

  const noteOf = ({ kind, fold, title, body }: Note) =>
    nodes.note.create({ kind, fold }, [nodes.note_title.create(null, inline(title, [], true)), ...blocks(body, true)])

  /** Where nothing is drawn as what it leads to, the comment above a link is a block like any other. */
  const webParts = (body: readonly RootContent[]) => (hasLive ? webPartsOf(body) : body.map((node): Part => ({ node })))

  const webLinkOf = (node: RootContent, as?: Part['as']) =>
    as && node.type === 'paragraph' ? livePartOf(node, as) : undefined

  const walkthroughOf = (steps: readonly Step[]) =>
    nodes.walkthrough.create(
      null,
      steps.map(({ title, body }) =>
        nodes.step.create(null, [
          nodes.step_title.create(null, inline(title, [], true)),
          ...webParts(body).map(({ node, as }) => webLinkOf(node, as) ?? block(node, true, true))
        ])
      )
    )

  const answerOf = ({ question, body }: Answer) => {
    // The place where the answer is written is there before anybody wrote one.
    const isOpen = body.length === 1 && factsIn(body[0]) !== undefined
    return nodes.answer.create(null, [
      nodes.question.create(null, inline(question, [], true)),
      ...(isOpen ? [nodes.paragraph.create()] : []),
      ...blocks(body, true)
    ])
  }

  /** What stands at the top of a text, which can be more than one block of Markdown. */
  const readPart = ({ node, note, answer, steps, look, as }: Part): Node => {
    if (note) {
      return noteOf(note)
    }
    if (answer) {
      return answerOf(answer)
    }
    if (steps) {
      return walkthroughOf(steps)
    }
    return look ? table(node as Table, look) : (webLinkOf(node, as) ?? block(node, false))
  }

  return { readPart, keep }
}
