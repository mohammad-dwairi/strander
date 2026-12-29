import { type Command, NodeSelection, Selection, TextSelection } from 'prosemirror-state'

import { type Form, isLive, isOwn, isPart, type LivePart, shownAs, webAddress, type WebForm } from '@components/links'
import { isTextLine, marks, nodes } from '../schema'
import { isOnEmptyLine, stepAt } from '../steps'
import { linkAlone, linkAt, setLink } from './links'

/** Shows something of Strander where the cursor is, or below that block, and goes on writing under it. */
export const insertLive =
  ({ href, words, as = null }: LivePart): Command =>
  ({ selection, doc, tr }, dispatch) => {
    const { $from, to } = selection
    const step = stepAt($from)
    // From its title it goes to the start of what the step says.
    const depth = step ? 3 : 1
    const end = $from.depth > 0 ? $from.after(depth) : to
    const start = isOnEmptyLine($from) ? $from.before(depth) : end
    const live = nodes.live.create({ href, words, as })
    const next = doc.resolve(end).nodeAfter
    const goesOn = !!next && isTextLine(next.type)
    tr.replaceWith(start, end, goesOn ? live : [live, nodes.paragraph.create()])
    const below = tr.doc.resolve(start + live.nodeSize + 1)
    dispatch?.(tr.setSelection(Selection.near(below)).scrollIntoView())
    return true
  }

/** Shows what the link at the cursor leads to: in its place when it stands alone, and else below its block. */
export const showAs =
  (form: WebForm): Command =>
  (state, dispatch) => {
    const link = linkAt(state)
    const isWeb = !!webAddress(link?.href)
    if (!link || !(isWeb || isOwn(link.href))) {
      return false
    }
    const words = state.doc.textBetween(link.from, link.to).trim()
    const part = { href: shownAs(link.href, form), words, as: isWeb ? form : null }
    if (!linkAlone(state)) {
      return insertLive(part)(state, dispatch)
    }
    const { $from } = state.selection
    const live = nodes.live.create({ ...part, title: link.title })
    const { tr } = state
    tr.replaceWith($from.before(), $from.after(), live)
    tr.setSelection(NodeSelection.create(tr.doc, $from.before()))
    dispatch?.(tr.scrollIntoView())
    return true
  }

/** Makes the live part at a place a link again, with the cursor after it. */
const showAsLink =
  (at: number): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at)
    if (node?.type !== nodes.live) {
      return false
    }
    const { href, words, title } = node.attrs as Record<string, string>
    const mark = marks.link.create({ href: shownAs(href, 'link'), title })
    const text = state.schema.text(words || 'Link', [mark])
    const { tr } = state
    tr.replaceWith(at, at + node.nodeSize, nodes.paragraph.create(null, text))
    tr.setSelection(TextSelection.create(tr.doc, at + 1 + text.nodeSize))
    dispatch?.(tr.scrollIntoView())
    return true
  }

/** Gives the live part at a place another address, which can say that it is a link from now on, or one of the web another form. */
export const changePart =
  (at: number, href: string, form?: Form): Command =>
  (state, dispatch) => {
    if (state.doc.nodeAt(at)?.type !== nodes.live) {
      return false
    }
    if (webAddress(href) ? form === 'link' : !isLive(href)) {
      return showAsLink(at)(state, dispatch)
    }
    if (webAddress(href)) {
      dispatch?.(state.tr.setNodeAttribute(at, 'as', form))
      return true
    }
    dispatch?.(state.tr.setNodeAttribute(at, 'href', href))
    return true
  }

/** Puts another link in the place of the live part, or its words alone when the person took the link away. */
export const replacePart =
  (at: number, { href, words }: LivePart): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at)
    if (node?.type !== nodes.live) {
      return false
    }
    const text = (words: string, href: string) => state.schema.text(words, href ? [marks.link.create({ href })] : [])
    // Another page of the web is shown as the one before was.
    const as = webAddress(href) ? (node.attrs.as as WebForm | null) : null
    const next = isPart({ href, as })
      ? nodes.live.create({ href, words, as })
      : nodes.paragraph.create(null, text(words || (node.attrs.words as string) || 'Link', href))
    dispatch?.(state.tr.replaceWith(at, at + node.nodeSize, next))
    return true
  }

/** Puts a link where the cursor is: around the selected words, as a live part on an empty line, and else with its words. */
export const putLink =
  ({ href, words }: LivePart): Command =>
  (state, dispatch) => {
    if (linkAt(state) || !state.selection.empty) {
      return setLink(href)(state, dispatch)
    }
    if (!href) {
      return false
    }
    const { $from } = state.selection
    if (isOnEmptyLine($from) && isLive(href)) {
      return insertLive({ href, words })(state, dispatch)
    }
    const text = state.schema.text(words, [marks.link.create({ href })])
    dispatch?.(state.tr.replaceSelectionWith(text, false).scrollIntoView())
    return true
  }
