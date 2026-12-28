import type { FC } from 'react'
import { Label, RadioGroup } from 'react-aria-components'

import { TextArea, TextField } from '@components/controls'
import { TicketField, type TicketRef, type useTicketRows } from '@features/trackers'
import styles from '../github.module.css'
import { Choice } from './choice'

/** The longest title and text that GitHub takes, with some room. */
const LONGEST_TITLE = 256

const LONGEST_TEXT = 60_000

/** What the person chose or typed for a pull request. What is not here is Strander's proposal. */
export interface PullRequestDraft {
  readonly into?: string
  readonly title?: string
  readonly text?: string
  readonly isDraft?: boolean
  /** Null when they want none. */
  readonly ticket?: TicketRef | null
}

export interface PullRequestFormProps {
  readonly title: string
  readonly text: string
  readonly isDraft: boolean
  readonly tickets: ReturnType<typeof useTicketRows>
  readonly ticket?: TicketRef
  readonly onChange: (change: PullRequestDraft) => void
}

/** What a new pull request says, and what it is created as. */
export const PullRequestForm: FC<PullRequestFormProps> = ({ title, text, isDraft, tickets, ticket, onChange }) => (
  <>
    <TextField
      label="Title"
      value={title}
      onChange={(title) => onChange({ title })}
      validate={(title) => (title.trim() ? null : 'Write a title.')}
      maxLength={LONGEST_TITLE}
      autoFocus
    />
    <TextArea
      label="Description"
      help="It is Markdown, as in a comment on GitHub."
      value={text}
      onChange={(text) => onChange({ text })}
      maxLength={LONGEST_TEXT}
      rows={8}
    />
    <TicketField tickets={tickets} chosen={ticket} onChange={(ticket) => onChange({ ticket })} />
    <RadioGroup
      value={isDraft ? 'draft' : 'ready'}
      onChange={(value) => onChange({ isDraft: value === 'draft' })}
      className={styles.verdicts}
    >
      <Label className={styles.label}>Create it as</Label>
      <Choice value="ready" name="Ready for review" about="GitHub asks the people who review here." />
      <Choice value="draft" name="A draft" about="Others see it, and nobody is asked yet." />
    </RadioGroup>
    <p className={styles.small}>Everybody who can see the repository can read it there.</p>
  </>
)
