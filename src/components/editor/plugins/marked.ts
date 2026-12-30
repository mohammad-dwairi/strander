import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'

import { sentencesOf } from '@components/sentences'
import styles from '../editor.module.css'

interface Marked {
  /** The letters of the sentences that are marked, as `newSentences` gives them. */
  readonly letters: ReadonlySet<string>
  readonly shown: DecorationSet
}

const NONE: ReadonlySet<string> = new Set()

const markedKey = new PluginKey<Marked>('marked')

const draw = (doc: Node, letters: ReadonlySet<string>) => {
  if (letters.size === 0) {
    return DecorationSet.empty
  }
  const shown: Decoration[] = []
  doc.descendants((node, at) => {
    if (!node.isTextblock) {
      return
    }
    // Each sign that is no letter counts as one, so that a place in the words is a place in the block.
    const words = node.textBetween(0, node.content.size, '\n', '\n')
    for (const { 0: line, index } of words.matchAll(/[^\n]+/g)) {
      for (const { from, to, letters: own } of sentencesOf(line)) {
        if (letters.has(own)) {
          const start = at + 1 + index
          shown.push(
            Decoration.inline(start + from, start + to, {
              class: styles.marked
            })
          )
        }
      }
    }
  })
  return DecorationSet.create(doc, shown)
}

/** Marks sentences of a text, such as the ones that an app has just written. It changes nothing of what is said. */
export const marked: Plugin<Marked> = new Plugin({
  key: markedKey,
  state: {
    init: () => ({ letters: NONE, shown: DecorationSet.empty }),
    apply: (tr, before) => {
      const letters = (tr.getMeta(markedKey) as ReadonlySet<string> | undefined) ?? before.letters
      if (letters === before.letters && !tr.docChanged) {
        return before
      }
      return { letters, shown: draw(tr.doc, letters) }
    }
  },
  props: {
    decorations: (state) => markedKey.getState(state)?.shown
  }
})

/** Says which sentences are marked from now on. */
export const mark = (view: EditorView, letters: ReadonlySet<string> = NONE) => {
  if (markedKey.getState(view.state)?.letters !== letters) {
    view.dispatch(view.state.tr.setMeta(markedKey, letters))
  }
}
