import type { FC } from 'react'

import { WritingField } from '@components/controls'
import { Editor } from '@components/editor'
import type { TicketWritings, useTicketWriting } from '@records/tracker'
import { MOST_TITLE } from './limits'
import styles from './ticket-body.module.css'

interface TicketTextProps {
  readonly id: string
  /** What is typed by now. */
  readonly draft: NonNullable<ReturnType<typeof useTicketWriting>['writing']>['draft']
  readonly writings: TicketWritings
  readonly isBeside: boolean
}

/** The title and the description of a ticket, which are written where they are read. */
export const TicketText: FC<TicketTextProps> = ({ id, draft, writings, isBeside }) => (
  <>
    <div
      role="heading"
      aria-level={isBeside ? 3 : 1}
      aria-label={draft.title.trim() || 'No title'}
      className={styles.title}
    >
      <WritingField
        label="Title"
        isLine
        value={draft.title}
        onChange={(title) => writings.change(id, { title })}
        maxLength={MOST_TITLE}
        placeholder="Title"
      />
    </div>
    {!draft.title.trim() && (
      <p role="status" className={styles.nothing}>
        It keeps its last title until you give it another.
      </p>
    )}
    <div className={styles.description}>
      <Editor
        label="Description"
        text={draft.description}
        onChange={(description) => writings.change(id, { description })}
        level={3}
        placeholder="Describe it"
        maxLength={100_000}
        isInCard={isBeside}
      />
    </div>
  </>
)
