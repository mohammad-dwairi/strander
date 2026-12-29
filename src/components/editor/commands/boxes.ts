import { chainCommands } from 'prosemirror-commands'
import { Fragment, type Node, type NodeType } from 'prosemirror-model'
import { type Command, Selection, TextSelection } from 'prosemirror-state'

import type { Fold, NoteKind } from '@components/markdown'
import { hasFacts } from '../looks'
import { isBox, isTextLine, nodes } from '../schema'
import { inTurn } from './in-turn'
import { onLines } from './lines'
import { outOfList } from './lists'

/** Words for the first line of a note or an answer, which takes less than any other. */
const headOf = (type: NodeType, words: Fragment) => {
  const head = type === nodes.note ? nodes.note_title : nodes.question
  const content = words.content.map((node) =>
    node.isText || head === nodes.question
      ? node.mark(head.allowedMarks(node.marks))
      : node.type.schema.text(' ', node.marks)
  )
  return head.create(null, content)
}

/**
 * Makes a note or an answer of the block at the top that the cursor is in. The words of a quote or of a note are what it
 * says, and a line is the question of an answer.
 */
const toBox =
  (type: NodeType, attrs?: NoteAttrs): Command =>
  (state, dispatch) => {
    const { $from } = state.selection
    if ($from.depth === 0) {
      return false
    }
    const top = $from.node(1)
    const at = $from.before(1)
    const isNote = type === nodes.note
    let head = Fragment.empty
    let body: readonly Node[]
    // Of one that is folded only the title is in sight, and an answer begins with its question.
    const isInBody = isNote && !attrs?.fold
    let inside = at + 2
    if (isTextLine(top.type)) {
      if (!isNote) {
        head = top.content
      }
      body = [nodes.paragraph.create(null, isNote ? top.content : null)]
      if (isInBody) {
        inside = $from.pos + 3
      }
      if (!isNote) {
        inside = $from.pos + 1
      }
    } else if (top.type === nodes.blockquote) {
      body = top.children
      if (isInBody) {
        inside = $from.pos + 2
      }
    } else if (isBox(top)) {
      head = top.firstChild!.content
      body = top.children.slice(1)
      inside = $from.pos
    } else {
      return false
    }
    const box = type.create(attrs, [headOf(type, head), ...body])
    // It is that already.
    if (box.eq(top)) {
      return true
    }
    const { tr } = state
    tr.replaceWith(at, at + top.nodeSize, box)
    tr.setSelection(Selection.near(tr.doc.resolve(inside)))
    dispatch?.(tr.scrollIntoView())
    return true
  }

export interface NoteAttrs {
  readonly kind: NoteKind
  readonly fold: Fold
}

/** The same for a line that can be in a list. */
export const box = (type: NodeType, attrs?: NoteAttrs): Command =>
  chainCommands(toBox(type, attrs), onLines(inTurn(outOfList, toBox(type, attrs))))

export const note = (kind: NoteKind, fold: Fold = '') => box(nodes.note, { kind, fold })

/** Gives the note at a place another kind, or lets it open and close. */
export const changeNote =
  (at: number, attrs: Partial<NoteAttrs>): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at)
    if (node?.type !== nodes.note) {
      return false
    }
    dispatch?.(state.tr.setNodeMarkup(at, null, { ...node.attrs, ...attrs }))
    return true
  }

/** Leaves the blocks of the note or the answer at a place, with its first line as a paragraph. */
export const unbox =
  (at: number): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at)
    if (!isBox(node)) {
      return false
    }
    const [{ content }, ...body] = node!.children
    const isEmpty = body.length === 1 && body[0].content.size === 0
    const blocks = [
      ...(content.size > 0 ? [nodes.paragraph.create(null, content)] : []),
      ...(isEmpty && content.size > 0 ? [] : body)
    ]
    const { tr } = state
    tr.replaceWith(at, at + node!.nodeSize, blocks)
    tr.setSelection(Selection.near(tr.doc.resolve(at + 1)))
    dispatch?.(tr.scrollIntoView())
    return true
  }

/** Adds a line to the facts of the answer at a place, and selects what it says. */
export const addFact =
  (at: number, name: string, says: string): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at)
    if (node?.type !== nodes.answer) {
      return false
    }
    const line = nodes.paragraph.create(null, state.schema.text(`${name}: ${says}`))
    const item = nodes.list_item.create(null, line)
    const end = at + node.nodeSize - 1
    const isAfterFacts = hasFacts(node)
    const { tr } = state
    tr.insert(isAfterFacts ? end - 1 : end, isAfterFacts ? item : nodes.bullet_list.create(null, item))
    // Behind the end of the line, the item, the list and the answer.
    const to = at + tr.doc.nodeAt(at)!.nodeSize - 4
    tr.setSelection(TextSelection.create(tr.doc, to - says.length, to))
    dispatch?.(tr.scrollIntoView())
    return true
  }

/** The note or the answer whose first line the cursor is in, with where it is. */
export const boxOfHead = ({ $from }: Selection) => {
  const { type } = $from.parent
  if (type !== nodes.note_title && type !== nodes.question) {
    return undefined
  }
  return { at: $from.before(1), node: $from.node(1) }
}

/** Return in the first line of a note or an answer goes on to what it says. */
export const leaveHead: Command = (state, dispatch) => {
  const box = boxOfHead(state.selection)
  if (!box) {
    return false
  }
  const start = box.at + 1 + box.node.firstChild!.nodeSize
  const { tr } = state
  if (!isTextLine(box.node.child(1).type)) {
    tr.insert(start, nodes.paragraph.create())
  }
  tr.setSelection(TextSelection.create(tr.doc, start + 1))
  dispatch?.(tr.scrollIntoView())
  return true
}
