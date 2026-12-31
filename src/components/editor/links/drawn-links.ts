import type { Node } from 'prosemirror-model'
import { Decoration, DecorationSet } from 'prosemirror-view'

import { shownKeys } from '@components/keymap'
import {
  type FileLinks,
  fileOf,
  isOwn,
  type Live,
  noteOf,
  noteOfAddress,
  noteOfRecord,
  noteOfWeb,
  recordAt,
  webAddress
} from '@components/links'
import styles from '../editor.module.css'
import { marks } from '../schema'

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

/** The same of a link to a file. Beside the code, that shows where it leads. */
const toldOfFile = (file: string, { href, words }: LinkInText, files?: FileLinks) => {
  const state = files?.states.get(file)
  const isThere = state === 'there'
  const leads = { 'data-file': file, 'data-href': href }
  return files?.lead && isThere
    ? { text: '', opens: leads }
    : { text: noteOf(file, words, state), opens: isThere && { ...leads, title: openWords(file) } }
}

/** What is told of a link after its words, and what a press on them reads where it leads somewhere. */
const toldOf = (link: LinkInText, files?: FileLinks, live?: Live) => {
  const { href, words } = link
  const file = fileOf(href)
  if (file) {
    return toldOfFile(file, link, files)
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
  return { text: address ? noteOfAddress(words, address) : '' }
}

const addressOf = (text: string) => {
  const element = document.createElement('span')
  element.className = styles.address
  element.textContent = text
  return element
}

/** Where links lead to, after their words, as in a text that is only read. */
export const drawLinks = (doc: Node, files?: FileLinks, live?: Live) => {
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
    // Where the code stands beside the text, a link to a file has a bar of its own.
    const isOfCode = files?.aim && fileOf(href)
    if (live && !isOfCode && (isOwn(href) || webAddress(href))) {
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
