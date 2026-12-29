import type { Node } from 'prosemirror-model'
import { type Command, type EditorState, Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'

import { shownKeys } from '@components/keymap'
import {
  type FileLinks,
  fileOf,
  isOwn,
  linesAt,
  type Live,
  noteOf,
  noteOfRecord,
  noteOfWeb,
  recordAt,
  webAddress
} from '@components/links'
import { linkAt, putLink } from '../commands'
import styles from '../editor.module.css'
import { marks } from '../schema'

interface Links {
  /** What the links to files can do, where they can do something. */
  readonly files?: FileLinks
  /** The same for the links to records. */
  readonly live?: Live
  readonly shown: DecorationSet
}

const linksKey = new PluginKey<Links>('links')

const filesOf = (state: EditorState) => linksKey.getState(state)?.files

/** A link, with its words and where it is. */
interface LinkInText {
  readonly from: number
  to: number
  readonly href: string
  words: string
}

/** Every link of a text. */
const linksIn = (doc: Node) => {
  const all: LinkInText[] = []
  doc.descendants((node, at, parent, place) => {
    const link = marks.link.isInSet(node.marks)
    if (!link) {
      return
    }
    const { href } = link.attrs as { href: string }
    const to = at + node.nodeSize
    // One link can be in more than one piece, such as one that is bold in part.
    const before = place > 0 && parent!.child(place - 1)
    const last = all.at(-1)
    if (before && last && link.isInSet(before.marks)) {
      last.to = to
      last.words += node.textContent
    } else {
      all.push({ from: at, to, href, words: node.textContent })
    }
  })
  return all
}

/** The files that the links of a text lead to. */
export const linkedFiles = (doc: Node) => linksIn(doc).flatMap(({ href }) => fileOf(href) ?? [])

/** What opens the menu of a link, which the editor draws: a press on the words leads to what they name. */
const optionsButton = () => {
  const button = document.createElement('button')
  button.type = 'button'
  button.tabIndex = -1
  button.className = styles.options
  // The focus stays in the text, and comes back to it from the menu.
  button.addEventListener('mousedown', (event) => event.preventDefault())
  button.contentEditable = 'false'
  button.dataset.linkOptions = ''
  button.setAttribute('aria-label', 'Link options')
  button.title = 'Link options (⇧F10)'
  return button
}

const openWords = (name: string) => {
  const keys = shownKeys('openLink')
  return `Open ${name}${keys ? ` (${keys})` : ''}`
}

/** What is told of a link after its words, and what a press on them reads where it leads somewhere. */
const toldOf = ({ href, words }: LinkInText, files?: FileLinks, live?: Live) => {
  const file = fileOf(href)
  if (file) {
    const state = files?.states.get(file)
    const line = String(linesAt(href)?.from ?? '')
    return {
      text: noteOf(file, words, state),
      opens: state === 'there' && { 'data-file': file, 'data-line': line, title: openWords(file) }
    }
  }
  if (recordAt(href)) {
    const name = live?.names.get(href)
    return { text: noteOfRecord(words, name), opens: name && { 'data-record': href, title: openWords(name) } }
  }
  const address = webAddress(href)
  if (address && live?.openWeb) {
    return {
      text: noteOfWeb(words, address),
      opens: { 'data-web': address, title: openWords(`${address} in your browser`) }
    }
  }
  return { text: address && address !== words && address !== `${words}/` ? ` (${address})` : '' }
}

const addressOf = (text: string) => {
  const element = document.createElement('span')
  element.className = styles.address
  element.textContent = text
  return element
}

/** Where links lead to, after their words, as in a text that is only read. */
const draw = (doc: Node, files?: FileLinks, live?: Live) => {
  const shown: Decoration[] = []
  for (const link of linksIn(doc)) {
    const { from, to, href } = link
    const { text, opens } = toldOf(link, files, live)
    if (opens) {
      shown.push(Decoration.inline(from, to, { class: styles.file, ...opens }))
    }
    if (text) {
      shown.push(Decoration.widget(to, () => addressOf(text), { side: 1, marks: [], key: text, ignoreSelection: true }))
    }
    if (live && (isOwn(href) || webAddress(href))) {
      shown.push(
        Decoration.widget(to, optionsButton, {
          side: 2,
          marks: [],
          key: 'options',
          ignoreSelection: true,
          // The cursor stays where it is.
          stopEvent: () => true
        })
      )
    }
  }
  return DecorationSet.create(doc, shown)
}

/** The addresses of the records that the links of a text lead to. */
export const linkedRecords = (doc: Node) => linksIn(doc).flatMap(({ href }) => (recordAt(href) ? [href] : []))

/** Shows the file or the record of the link that the cursor is in, or opens its page of the web in the browser. */
export const openLink: Command = (state, dispatch) => {
  const href = linkAt(state)?.href
  const live = liveIn(state)
  if (href && live?.names.get(href)) {
    if (dispatch) {
      live.open(href)
    }
    return true
  }
  const address = webAddress(href)
  if (address && live?.openWeb) {
    if (dispatch) {
      live.openWeb(address)
    }
    return true
  }
  const file = fileOf(href)
  const files = filesOf(state)
  if (!file || files?.states.get(file) !== 'there') {
    return false
  }
  if (dispatch) {
    files.open(file, linesAt(href)?.from)
  }
  return true
}

/** Says where links lead, and opens that when the person presses one. */
export const links = new Plugin<Links>({
  key: linksKey,
  state: {
    init: (_, { doc }) => ({ shown: draw(doc) }),
    apply: (tr, before) => {
      const change = tr.getMeta(linksKey) as Pick<Links, 'files' | 'live'> | undefined
      if (!change && !tr.docChanged) {
        return before
      }
      const { files, live } = change ?? before
      return { files, live, shown: draw(tr.doc, files, live) }
    }
  },
  props: {
    decorations: (state) => linksKey.getState(state)?.shown,
    handleClick: (view, _, event) => {
      const isPlain = event.button === 0 && !event.shiftKey
      const { file, line, record, web } =
        (event.target as Element).closest<HTMLElement>('[data-file], [data-record], [data-web]')?.dataset ?? {}
      if (!isPlain || !(file || record || web)) {
        return false
      }
      if (file) {
        filesOf(view.state)?.open(file, Number(line) || undefined)
      } else if (record) {
        liveIn(view.state)?.open(record)
      } else {
        liveIn(view.state)?.openWeb?.(web!)
      }
      return true
    }
  }
})

/** Says what the links can do from now on. */
export const setLinks = (view: EditorView, files?: FileLinks, live?: Live) => {
  const before = linksKey.getState(view.state)
  if (before?.files !== files || before?.live !== live) {
    view.dispatch(view.state.tr.setMeta(linksKey, { files, live }))
  }
}

/** What the links to what is in Strander can do in a text. */
export const liveIn = (state: EditorState) => linksKey.getState(state)?.live

/** Lets the person choose what to link to, and links the selected words to it, or its name. */
export const chooseLink = async (view: EditorView) => {
  const link = await liveIn(view.state)?.choose(linkAt(view.state)?.href)
  // The person can be elsewhere by then.
  if (view.isDestroyed) {
    return
  }
  if (link) {
    putLink(link)(view.state, view.dispatch)
  }
  view.focus()
}
