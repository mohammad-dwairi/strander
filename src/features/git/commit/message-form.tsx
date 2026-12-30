import type { FC, KeyboardEvent } from 'react'

import { Button, TextArea } from '@components/controls'
import styles from '../git.module.css'

export interface MessageFormProps {
  readonly message: string
  readonly onMessage: (message: string) => void
  readonly canCommit: boolean
  /** Which of the two is under way. */
  readonly committing?: 'commit' | 'commit and push'
  readonly onCommit: (isPushed: boolean) => void
}

/** The message of the next commit, and what makes it. */
export const MessageForm: FC<MessageFormProps> = ({ message, onMessage, canCommit, committing, onCommit }) => {
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) {
      return
    }
    event.preventDefault()
    onCommit(false)
  }
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        onCommit(false)
      }}
      onKeyDown={onKey}
    >
      <TextArea
        label="Commit message"
        rows={3}
        value={message}
        onChange={onMessage}
        isReadOnly={committing !== undefined}
        maxLength={20_000}
      />
      {/* They fill the width, and the one that is used most is the larger one. */}
      <div className={styles.answers}>
        <Button
          kind="primary"
          type="submit"
          isDisabled={!canCommit && committing !== 'commit'}
          isPending={committing === 'commit'}
        >
          Commit
        </Button>
        <Button
          isDisabled={!canCommit && committing !== 'commit and push'}
          isPending={committing === 'commit and push'}
          onPress={() => onCommit(true)}
        >
          Commit and push
        </Button>
      </div>
    </form>
  )
}
