import { Fragment, type Node, Slice } from 'prosemirror-model'
import type { EditorView } from 'prosemirror-view'

import { readSyntax, readSyntaxAside, SHORT } from '@components/markdown'
import { nodes, schema } from '../schema'
import { isOnEmptyLine } from '../steps'
import { cellAt, clearCells, gridIn, pasteGrid } from '../table'
import { open, type ReadOptions, writeBlocks } from '../text'

/** What a text cannot hold, and a paste can bring: control characters but line ends and tabs. */
// eslint-disable-next-line no-control-regex
const controls = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g

/**
 * What a pasted text is, with its ends open where they are lines, so that they go on in the line that is there. The
 * blanks at its ends, which are none of its Markdown, stay between the words.
 */
const sliceOf = (doc: Node, text: string) => {
  const isLine = (node: Node | null) => node?.type === nodes.paragraph
  const [isOpen, isOpenAtEnd] = [isLine(doc.firstChild), isLine(doc.lastChild)]
  const [before] = /^ */.exec(text)!
  // Of blanks alone the start is all there is.
  const [after] = text.trim() ? / *$/.exec(text)! : ['']
  let { content } = doc
  const put = (place: number, words: string, isFirst: boolean) => {
    const line = content.child(place)
    const blank = Fragment.from(schema.text(words))
    const { content: old } = line
    const all = isFirst ? blank.append(old) : old.append(blank)
    content = content.replaceChild(place, line.copy(all))
  }
  if (isOpen && before) {
    put(0, before, true)
  }
  if (isOpenAtEnd && after) {
    put(content.childCount - 1, after, false)
  }
  return new Slice(content, isOpen ? 1 : 0, isOpenAtEnd ? 1 : 0)
}

/** A text whose Markdown cannot be read, line by line. */
const linesOf = (text: string) =>
  nodes.doc.create(
    null,
    text.split(/\n+/).map((line) => nodes.paragraph.create(null, line ? schema.text(line) : []))
  )

/**
 * Takes the words of the clipboard, and nothing else of it: they are read as Markdown, and the HTML beside them never
 * is, because it is a page that somebody else wrote.
 */
export const paste = (view: EditorView, clipboard: DataTransfer, options: ReadOptions) => {
  const text = clipboard.getData('text/plain').replace(/\r\n?/g, '\n').replace(controls, '')
  if (!text) {
    return
  }
  const { state } = view
  if (state.selection.$from.parent.type.spec.code) {
    view.dispatch(state.tr.insertText(text).scrollIntoView())
    return
  }
  const { $from } = state.selection
  // Or on a block that is selected as a whole, which it takes the place of.
  const isOnFreeLine = $from.depth === 0 || isOnEmptyLine($from)
  const grid = gridIn(text)
  const cells = grid && pasteGrid(view.state, grid)
  if (cells) {
    return view.dispatch(cells)
  }
  if (cellAt(view.state.selection.$from))
  // A cell holds one line.
  {
    return view.dispatch(
      (clearCells(view.state) ?? view.state.tr).insertText(text.trim().replace(/\s+/g, ' ')).scrollIntoView()
    )
  }
  // A link alone goes on in the words around it, and is shown as what it leads to on a line of its own, as `putLink` has it.
  const hasLive = options.hasLive && (isOnFreeLine || text.trim().includes('\n'))
  const insert = (doc: Node) => {
    if (view.isDestroyed) {
      return
    }
    const { tr } = view.state
    view.dispatch(tr.replaceSelection(sliceOf(doc, text)).scrollIntoView())
  }
  if (text.length > SHORT) {
    const { signal } = new AbortController()
    void readSyntaxAside(signal, text).then((syntax) =>
      insert(syntax ? open(text, syntax, { ...options, hasLive }).doc : linesOf(text))
    )
    return
  }
  try {
    insert(open(text, readSyntax(text), { ...options, hasLive }).doc)
  } catch {
    insert(linesOf(text))
  }
}

/** A part of the text as Markdown, or as its words alone when it is within one line. */
export const clipboardText = ({ content, openStart, openEnd }: Slice): string => {
  let inner = content
  let depth = Math.min(openStart, openEnd)
  let around: Node | undefined
  while (depth > 0 && inner.childCount === 1) {
    around = inner.firstChild!
    inner = around.content
    depth -= 1
  }
  const [first] = inner.content
  if (!first) {
    return ''
  }
  if (first.type === nodes.table_row) {
    return inner.content.map((row) => row.children.map((cell) => cell.textContent).join('\t')).join('\n')
  }
  if (first.type === nodes.table_cell) {
    return inner.content.map((cell) => cell.textContent).join('\t')
  }
  if (first.type === nodes.step || first.type === nodes.list_item) {
    // They keep the kind of their list. One that is selected whole comes without it.
    const list = around ?? (first.type === nodes.step ? nodes.walkthrough : nodes.bullet_list).create(null, first)
    return writeBlocks(Fragment.from(list.copy(inner)))
  }
  if (first.isInline) {
    return inner.textBetween(0, inner.size, '\n', '\n')
  }
  return writeBlocks(inner)
}
