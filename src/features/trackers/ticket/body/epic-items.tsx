import type { FC } from 'react'
import { Button as RowButton } from 'react-aria-components'

import { Hint } from '@components/controls'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import { KindMark, StateWord, type Work } from '@records/tracker'
import { Heading } from './heading'
import { doneOf } from './subtasks'
import styles from './ticket-body.module.css'

interface EpicItemsProps {
  readonly work: Work
  readonly parts: readonly TicketSummary[]
  readonly onOpen: (id: string) => void
}

/** What is in an epic, and how far each is. */
export const EpicItems: FC<EpicItemsProps> = ({ work, parts, onOpen }) => (
  <section aria-label="Items">
    <Heading note={parts.length > 0 ? doneOf(work, parts) : undefined}>Items</Heading>
    {parts.length === 0 && (
      <p className={styles.nothing}>Nothing is in this epic yet. An item names its epic among its properties.</p>
    )}
    <ul className={styles.items}>
      {parts.map((part) => {
        const column = work.columnOf(part)
        return (
          <li key={part.id}>
            <RowButton className={styles.item} onPress={() => onOpen(part.id)}>
              <KindMark kind={part.kind} />
              <Hint text={part.title} className={styles.name}>
                {part.title}
              </Hint>
              <StateWord {...column} isFurther={work.isFurther(column)} hasMark />
              <span className={styles.key}>{work.keyOf(part)}</span>
            </RowButton>
          </li>
        )
      })}
    </ul>
  </section>
)
