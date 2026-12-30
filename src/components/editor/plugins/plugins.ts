import { history } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import { Plugin, Selection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

import type { Offer } from '../kinds'
import { links } from '../links'
import { boxLooks, codeColours } from '../looks'
import { nodes } from '../schema'
import { wholeTables } from '../table'
import type { ReadOptions } from '../text'
import { clipboardText, paste } from './clipboard'
import { focus } from './focus'
import { hints } from './hints'
import { actionKeys, keys, plainKeymap } from './keys'
import { linesOfStep } from './lines-of-step'
import { marked } from './marked'
import { presses } from './presses'
import { markdownRules } from './rules'
import { slashMenu } from './slash'

export interface PluginOptions extends ReadOptions, Offer {
  readonly placeholder: string
}

export const pluginsFor = ({ level, hasScreens, hasLive, keepsLines, placeholder }: PluginOptions) => [
  links,
  slashMenu({ level, hasScreens, hasLive }),
  new Plugin({
    props: {
      handleDOMEvents: {
        // Before ProseMirror hears of it, which would parse the HTML of the clipboard.
        paste: (view, event) => {
          event.preventDefault()
          if (event.clipboardData) {
            paste(view, event.clipboardData, { keepsLines, hasLive })
          }
          return true
        }
      },
      clipboardTextSerializer: clipboardText
    }
  }),
  markdownRules(level),
  actionKeys,
  keymap(keys),
  keymap(plainKeymap),
  history(),
  focus,
  marked,
  boxLooks,
  codeColours,
  ...(hasLive ? [linesOfStep] : []),
  wholeTables,
  hints(placeholder),
  presses
]

/** Goes on below the last block, for a press under the text. */
export const writeBelow = (view: EditorView) => {
  const { state } = view
  const last = state.doc.lastChild!
  const { tr } = state
  const isFree = last.type === nodes.paragraph && last.content.size === 0
  if (!isFree) {
    tr.insert(state.doc.content.size, nodes.paragraph.create())
  }
  view.dispatch(tr.setSelection(Selection.atEnd(tr.doc)).scrollIntoView())
  view.focus()
}
