import { type Command, type EditorState, Plugin, PluginKey } from 'prosemirror-state'
import type { DecorationSet, EditorView } from 'prosemirror-view'

import { type FileLinks, fileOf, linesAt, type Live, type PointedLink, webAddress } from '@components/links'
import { linkAt, putLink } from '../commands'
import { drawLinks } from './drawn-links'

interface Links {
  /** What the links to files can do, where they can do something. */
  readonly files?: FileLinks
  /** The same for the links to records. */
  readonly live?: Live
  readonly shown: DecorationSet
}

const linksKey = new PluginKey<Links>('links')

const filesOf = (state: EditorState) => linksKey.getState(state)?.files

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
    files.open(file, linesAt(href))
  }
  return true
}

/** The link to a file that has an element of the text. */
export const pointedAt = (element: Element): PointedLink | undefined => {
  const words = element.closest<HTMLElement>('[data-file]')
  const { file, href } = words?.dataset ?? {}
  return words && file ? { file, lines: linesAt(href), words } : undefined
}

/** Opens what the words of a link lead to. */
const press = ({ state }: EditorView, { file, href, record, web }: DOMStringMap) => {
  if (file) {
    filesOf(state)?.open(file, linesAt(href))
  } else if (record) {
    liveIn(state)?.open(record)
  } else if (web) {
    liveIn(state)?.openWeb?.(web)
  }
}

/** Says where links lead, and opens that when the person presses one. */
export const links = new Plugin<Links>({
  key: linksKey,
  state: {
    init: (_, { doc }) => ({ shown: drawLinks(doc) }),
    apply: (tr, before) => {
      const change = tr.getMeta(linksKey) as Pick<Links, 'files' | 'live'> | undefined
      if (!change && !tr.docChanged) {
        return before
      }
      const { files, live } = change ?? before
      return { files, live, shown: drawLinks(tr.doc, files, live) }
    }
  },
  props: {
    decorations: (state) => linksKey.getState(state)?.shown,
    handleClick: (view, _, event) => {
      const pressed = (event.target as Element).closest<HTMLElement>('[data-file], [data-record], [data-web]')?.dataset
      // Beside the code, the cursor goes into a link to a file, which shows its lines.
      const isRead = pressed?.file && filesOf(view.state)?.lead
      if (!pressed || isRead || event.button !== 0 || event.shiftKey) {
        return false
      }
      press(view, pressed)
      return true
    },
    handleDOMEvents: {
      mouseover: (view, { target }) => {
        filesOf(view.state)?.lead?.point(pointedAt(target as Element))
      },
      mouseleave: (view) => {
        filesOf(view.state)?.lead?.point(undefined)
      }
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
