import type { EditorView } from 'prosemirror-view'
import type { FC } from 'react'

import { type Words, wordsBetween } from '../comments'
import { Tool } from './tool'

interface CommentToolProps {
  readonly view: EditorView
  /** Nothing where a text has no comments. */
  readonly onComment?: (words: Words) => void
}

/** Starts a comment on the words that are selected. */
export const CommentTool: FC<CommentToolProps> = ({ view, onComment }) =>
  onComment && (
    <Tool
      name="Comment"
      icon="comment"
      isOn={false}
      onPress={() => {
        const { doc, selection } = view.state
        const words = wordsBetween(doc, selection.from, selection.to)
        if (words) {
          onComment(words)
        }
      }}
    />
  )
