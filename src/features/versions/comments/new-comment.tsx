import type { FC } from 'react'

import { Button } from '@components/controls'
import type { Words } from '@ipc/types/words'
import styles from './comments.module.css'
import { SayField } from './say-field'

/** A comment that is being written. */
export interface NewCommentDraft {
  /** What it is about, or nothing for the whole document. */
  readonly words: Words | null
  readonly text: string
}

export interface NewCommentProps {
  readonly draft: NewCommentDraft
  readonly isBusy: boolean
  readonly onDraft: (draft?: NewCommentDraft) => void
  readonly onSend: () => void
}

/** Where a comment is written, below the words that it is about. */
export const NewComment: FC<NewCommentProps> = ({ draft, isBusy, onDraft, onSend }) => {
  const canSend = draft.text.trim() !== '' && !isBusy
  const send = () => {
    if (canSend) {
      onSend()
    }
  }
  return (
    <section aria-label="New comment" className={styles.card} data-chosen>
      <p className={styles.about} data-words={draft.words ? '' : undefined}>
        {draft.words?.said ?? 'About the whole document'}
      </p>
      <SayField
        // Other words are another comment, which takes the focus again.
        key={draft.words?.said}
        label="What do you want to say?"
        text={draft.text}
        onChange={(text) => onDraft({ ...draft, text })}
        autoFocus
        onSend={send}
      >
        <Button onPress={() => onDraft()}>Cancel</Button>
        <Button kind="primary" isDisabled={!canSend} onPress={send}>
          Comment
        </Button>
      </SayField>
    </section>
  )
}
