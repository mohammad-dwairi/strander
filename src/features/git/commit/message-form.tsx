import type { FC, KeyboardEvent } from 'react'

import { Button, TextArea } from '@components/controls'
import styles from '../git.module.css'

export interface MessageFormProps {
  readonly message: string
  readonly onMessage: (message: string) => void
  readonly canCommit: boolean
  readonly isCommitting: boolean
  readonly onCommit: (isPushed: boolean) => void
}

/** The message of the next commit, and what makes it. */
export const MessageForm: FC<MessageFormProps> = ({ message, onMessage, canCommit, isCommitting, onCommit }) => {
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
        isReadOnly={isCommitting}
        maxLength={20_000}
      />
      {/* They fill the width, and the one that is used most is the larger one. */}
      <div className={styles.answers}>
        <Button kind="primary" type="submit" isDisabled={!canCommit}>
          Commit
        </Button>
        <Button isDisabled={!canCommit} onPress={() => onCommit(true)}>
          Commit and push
        </Button>
      </div>
    </form>
  )
}
