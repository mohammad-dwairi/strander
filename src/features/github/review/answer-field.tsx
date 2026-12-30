import type { FC } from 'react'

import { Banner, Button, WritingField } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useSendAnswer } from '@records/pull-request'
import { errorWords } from '@records/words'
import { MOST_LETTERS } from './limits'
import styles from './talk.module.css'

export interface AnswerFieldProps {
  readonly codebase: CodebaseOfProject
  readonly number: number
  /** What it answers, as GitHub counts comments. */
  readonly comment: number
  /** Who said that. */
  readonly author: string
  readonly text: string
  readonly onChange: (text: string) => void
  /** Called with what is on GitHub by then. */
  readonly onSent: (text: string) => void
}

/** Where a comment is answered. It goes to GitHub when the person presses the button, and at no other time. */
export const AnswerField: FC<AnswerFieldProps> = ({ codebase, number, comment, author, text, onChange, onSent }) => {
  const send = useSendAnswer(codebase, number)
  const isBlank = !text.trim()
  return (
    <div className={styles.answering}>
      <div className={styles.answer}>
        <div className={styles.field}>
          <WritingField
            label={`Answer ${author}`}
            value={text}
            onChange={onChange}
            maxLength={MOST_LETTERS}
            placeholder="Answer"
          />
        </div>
        <Button
          kind="primary"
          isDisabled={isBlank}
          isPending={send.isPending}
          onPress={() => send.mutate({ comment, text }, { onSuccess: () => onSent(text) })}
        >
          Send to GitHub
        </Button>
      </div>
      {send.error && <Banner>{errorWords(send.error)}</Banner>}
    </div>
  )
}
