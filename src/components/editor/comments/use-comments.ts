import type { EditorView } from 'prosemirror-view'
import { type MouseEvent, useEffect } from 'react'

import { type CommentedWords, showCommented } from './commented'
import type { Words } from './words'

/** The comments on a text, which are written and read beside it. */
export interface TextComments {
  readonly commented: readonly CommentedWords[]
  /** Starts a comment on the words that are selected. */
  readonly onAdd: (words: Words) => void
  /** The person pressed words that have a comment. */
  readonly onChoose: (id: string) => void
}

const none: readonly CommentedWords[] = []

/** Shows in a text which words have a comment, and brings the chosen ones in sight. Gives what a press in the text does. */
export const useComments = (view: EditorView | undefined, comments?: TextComments) => {
  const commented = comments?.commented ?? none
  useEffect(() => {
    if (view) {
      showCommented(view, commented)
    }
  }, [view, commented])
  const chosen = commented.find(({ isChosen }) => isChosen)?.id
  useEffect(() => {
    if (view && chosen) {
      view.dom.querySelector(`[data-comment="${CSS.escape(chosen)}"]`)?.scrollIntoView({ block: 'nearest' })
    }
  }, [view, chosen])
  return (event: MouseEvent) => {
    const id = (event.target as Element).closest('[data-comment]')?.getAttribute('data-comment')
    if (id && view?.state.selection.empty) {
      comments?.onChoose(id)
    }
  }
}
