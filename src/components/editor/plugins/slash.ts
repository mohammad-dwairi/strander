import { type Command, Plugin, PluginKey } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

import { inTurn, isBlockKind, turnInto } from '../commands'
import { findKinds, type Offer, type Offered } from '../kinds'
import { chooseLink } from '../links'
import { isTextLine, marks } from '../schema'

/** The menu that "/" opens: where the sign is, what is typed after it, and which kind is chosen. */
export interface Slash {
  readonly from: number
  readonly query: string
  readonly chosen: number
}

export const slashKey = new PluginKey<Slash | undefined>('slash')

type SlashChange = { from: number } | { chosen: number } | 'close'

/** Puts a kind of block in the place of "/" and what was typed after it. */
export const pickKind = (view: EditorView, kind: Offered) => {
  const slash = slashKey.getState(view.state)
  if (!slash) {
    return
  }
  const { head } = view.state.selection
  const clear: Command = (state, step) => {
    step?.(state.tr.delete(slash.from, head))
    return true
  }
  if (isBlockKind(kind.id)) {
    inTurn(clear, turnInto[kind.id])(view.state, view.dispatch)
    view.focus()
    return
  }
  clear(view.state, view.dispatch)
  view.focus()
  void chooseLink(view)
}

export const slashMenu = (offer: Offer) =>
  new Plugin<Slash | undefined>({
    key: slashKey,
    state: {
      init: () => undefined,
      apply: (tr, before, _, state) => {
        const change = tr.getMeta(slashKey) as SlashChange | undefined
        if (change === 'close') {
          return undefined
        }
        if (change && 'from' in change) {
          return { from: change.from, query: '', chosen: 0 }
        }
        if (!before) {
          return undefined
        }
        const from = tr.mapping.map(before.from, -1)
        const { $head, empty, head } = state.selection
        const isIn = empty && head > from && $head.start() <= from
        const typed = isIn ? state.doc.textBetween(from, head) : ''
        if (!/^\/[^\s/][^/]*$|^\/$/.test(typed)) {
          return undefined
        }
        const query = typed.slice(1)
        if (findKinds(offer, query).length === 0) {
          return undefined
        }
        if (change) {
          return { from, query, chosen: change.chosen }
        }
        return {
          from,
          query,
          chosen: query === before.query ? before.chosen : 0
        }
      }
    },
    props: {
      // Only a "/" that is typed opens the menu, at the start of a word: never one that is there already.
      handleTextInput: (view, from, to, text) => {
        const { $from } = view.state.selection
        const before = $from.parent.textBetween(0, $from.parentOffset, ' ', ' ')
        const isLine = isTextLine($from.parent.type)
        const isInCode = marks.code.isInSet($from.marks())
        if (text !== '/' || !isLine || isInCode || !/(^|\s)$/.test(before)) {
          return false
        }
        view.dispatch(view.state.tr.insertText('/', from, to).setMeta(slashKey, { from }))
        return true
      },
      handleKeyDown: (view, event) => {
        const slash = slashKey.getState(view.state)
        // An input method that composes a word takes these keys itself.
        if (!slash || event.isComposing) {
          return false
        }
        const kinds = findKinds(offer, slash.query)
        const go = (change: SlashChange) => {
          view.dispatch(view.state.tr.setMeta(slashKey, change))
          return true
        }
        const { chosen } = slash
        const { length } = kinds
        switch (event.key) {
          case 'ArrowDown':
            return go({ chosen: (chosen + 1) % length })
          case 'ArrowUp':
            return go({ chosen: (chosen + length - 1) % length })
          case 'Escape':
            return go('close')
          case 'Enter':
          case 'Tab':
            pickKind(view, kinds[chosen])
            return true
        }
        return false
      }
    }
  })
