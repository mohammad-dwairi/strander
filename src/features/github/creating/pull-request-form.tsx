import type { FC } from 'react'

import { WritingField } from '@components/controls'
import { Editor } from '@components/editor'
import { TicketField, type TicketRef, type useTicketRows } from '@features/trackers'
import { LONGEST_TEXT, LONGEST_TITLE, type PullRequestDraft } from './draft'
import styles from './new-pull-request.module.css'

export interface PullRequestFormProps {
  readonly title: string
  /** Whether the person wrote it, and no commit. */
  readonly isOwnTitle: boolean
  readonly commitCount: number
  /** Whether they wanted to create it without one. */
  readonly isUntitled: boolean
  readonly text: string
  readonly tickets: ReturnType<typeof useTicketRows>
  readonly ticket?: TicketRef
  readonly onChange: (change: PullRequestDraft) => void
}

/** What a new pull request says, written where it is read. */
export const PullRequestForm: FC<PullRequestFormProps> = ({
  title,
  isOwnTitle,
  commitCount,
  isUntitled,
  text,
  tickets,
  ticket,
  onChange
}) => (
  <>
    <div>
      <div className={styles.title}>
        <WritingField
          label="Title"
          isLine
          value={title}
          onChange={(title) => onChange({ title })}
          maxLength={LONGEST_TITLE}
          placeholder="Title"
          autoFocus
        />
      </div>
      {isUntitled ? (
        <p role="alert" className={styles.missing}>
          Write a title.
        </p>
      ) : (
        !isOwnTitle &&
        title && (
          <p className={styles.from}>
            {`From your ${commitCount === 1 ? '' : 'first '}commit. Write another title if you like.`}
          </p>
        )
      )}
    </div>
    <div>
      <Editor
        label="Description"
        text={text}
        onChange={(text) => onChange({ text })}
        level={3}
        placeholder="Say what it changes, and why"
        maxLength={LONGEST_TEXT}
        isField
      />
      <p className={styles.from}>Everybody who can see the repository can read it there.</p>
    </div>
    <TicketField tickets={tickets} chosen={ticket} onChange={(ticket) => onChange({ ticket })} />
  </>
)
