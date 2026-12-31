import { type EditorState, Plugin, PluginKey, TextSelection, type Transaction } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'

import type { FileLinks } from '@components/links'
import { linkAt } from '../commands'
import styles from '../editor.module.css'
import { marks } from '../schema'

interface Range {
  readonly from: number
  readonly to: number
}

const aimedKey = new PluginKey<Range | null>('aimed')

/** Marks the words whose lines the person chooses, who looks at the code meanwhile. */
export const aimed = new Plugin<Range | null>({
  key: aimedKey,
  state: {
    init: () => null,
    apply: (tr, before) => {
      const said = tr.getMeta(aimedKey) as Range | null | undefined
      if (said !== undefined || !before) {
        return said ?? null
      }
      const [from, to] = [tr.mapping.map(before.from), tr.mapping.map(before.to, -1)]
      return from < to ? { from, to } : null
    }
  },
  props: {
    decorations: (state) => {
      const at = aimedKey.getState(state)
      return at && DecorationSet.create(state.doc, [Decoration.inline(at.from, at.to, { class: styles.aimed })])
    }
  }
})

/** Whether the person chooses lines for some words now. */
export const isAiming = (state: EditorState) => Boolean(aimedKey.getState(state))

/** Gives every link that is there the address that it has from now on. */
const pinAll = (tr: Transaction, pinned: (href: string) => string) =>
  tr.doc.descendants((node, at) => {
    const link = marks.link.isInSet(node.marks)
    if (link) {
      const { href } = link.attrs as { href: string }
      tr.addMark(at, at + node.nodeSize, marks.link.create({ ...link.attrs, href: pinned(href) }))
    }
  })

/** Lets the person choose the lines that the selected words are about, or those of the link that the cursor is in, and links them. */
export const aimLink = async (view: EditorView, aim: NonNullable<FileLinks['aim']>) => {
  const { state } = view
  const { from, to } = linkAt(state) ?? state.selection
  view.dispatch(state.tr.setMeta(aimedKey, { from, to }))
  const chosen = await aim(state.doc.textBetween(from, to, ' '))
  // The person can be elsewhere by then.
  if (view.isDestroyed) {
    return
  }
  const at = aimedKey.getState(view.state)
  const { tr } = view.state
  tr.setMeta(aimedKey, null)
  if (chosen && at) {
    if (chosen.pinned) {
      pinAll(tr, chosen.pinned)
    }
    tr.removeMark(at.from, at.to, marks.link).addMark(at.from, at.to, marks.link.create({ href: chosen.href }))
    // The cursor is in the link, which shows its lines.
    tr.setSelection(TextSelection.create(tr.doc, at.to))
  }
  view.dispatch(tr)
  view.focus()
}
