import { type FC, useState } from 'react'

import { Banner, Button, Buttons, TextArea } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { linesWords, type OpenComment, useWriteReview } from '@records/pull-request'
import { errorWords } from '@records/words'
import styles from '../github.module.css'
import { MOST_LETTERS } from './limits'

export interface CommentFormProps {
  readonly codebase: CodebaseOfProject
  readonly number: number
  readonly open: OpenComment
  readonly onChange: (comment: OpenComment) => void
  /** Called once it is kept, and when the person leaves it. */
  readonly onClose: () => void
}

/** Where a comment is written. It goes into the review, and nowhere else. */
export const CommentForm: FC<CommentFormProps> = ({ codebase, number, open, onChange, onClose }) => {
  const { keep } = useWriteReview(codebase, number)
  // The keys go on where they were before.
  const [origin] = useState(() => document.activeElement)
  const close = () => {
    onClose()
    if (origin instanceof HTMLElement) {
      origin.focus({ preventScroll: true })
    }
  }
  const isNew = open.revision === undefined
  const isBlank = !open.text.trim()
  const add = () => {
    if (!isBlank && !keep.isPending) {
      keep.mutate(open, { onSuccess: close })
    }
  }
  return (
    <div
      className={styles.remark}
      data-is-own
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isBlank) {
          close()
        }
        if (event.key === 'Enter' && event.metaKey) {
          add()
        }
      }}
    >
      <TextArea
        label={`Comment on ${linesWords(open.spot)}`}
        value={open.text}
        onChange={(text) => onChange({ ...open, text })}
        maxLength={MOST_LETTERS}
        rows={3}
        autoFocus
      />
      {keep.error && <Banner>{errorWords(keep.error)}</Banner>}
      <Buttons>
        <Button onPress={close}>Cancel</Button>
        <Button isDisabled={isBlank} isPending={keep.isPending} onPress={add}>
          {isNew ? 'Add to review' : 'Save comment'}
        </Button>
      </Buttons>
    </div>
  )
}
