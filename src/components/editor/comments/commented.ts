import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'

import styles from '../editor.module.css'
import { isFromElsewhere } from '../elsewhere'
import { findWords, flatten, type Words } from './words'

/** Words that a comment is about. */
export interface CommentedWords {
  readonly id: string
  readonly words: Words
  /** Whether it is the comment that the person looks at. */
  readonly isChosen: boolean
}

interface Shown {
  readonly commented: readonly CommentedWords[]
  readonly shown: DecorationSet
}

const commentedKey = new PluginKey<Shown>('commented')

const draw = (doc: Node, commented: readonly CommentedWords[]) => {
  if (commented.length === 0) {
    return DecorationSet.empty
  }
  const flat = flatten(doc)
  return DecorationSet.create(
    doc,
    commented.flatMap(({ id, words, isChosen }) => {
      const found = findWords(flat, words)
      const attributes = {
        class: styles.commented,
        'data-comment': id,
        ...(isChosen && { 'data-chosen': '' })
      }
      return found ? Decoration.inline(found.from, found.to, attributes) : []
    })
  )
}

/** Marks the words that comments are about. They stay marked while somebody writes in them. */
export const commented: Plugin<Shown> = new Plugin({
  key: commentedKey,
  state: {
    init: (): Shown => ({ commented: [], shown: DecorationSet.empty }),
    apply: (tr, before): Shown => {
      const said = tr.getMeta(commentedKey) as readonly CommentedWords[] | undefined
      if (said || (tr.docChanged && isFromElsewhere(tr))) {
        const commented = said ?? before.commented
        return { commented, shown: draw(tr.doc, commented) }
      }
      return tr.docChanged ? { ...before, shown: before.shown.map(tr.mapping, tr.doc) } : before
    }
  },
  props: {
    decorations: (state) => commentedKey.getState(state)?.shown
  }
})

/** Says which words have a comment from now on. */
export const showCommented = (view: EditorView, commented: readonly CommentedWords[]) => {
  const before = commentedKey.getState(view.state)?.commented ?? []
  if (before.length > 0 || commented.length > 0) {
    view.dispatch(view.state.tr.setMeta(commentedKey, commented))
  }
}
