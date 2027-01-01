import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import type { ProjectQuestion } from '@ipc/types/project-question'
import styles from './questions-of-ticket.module.css'

export interface QuestionsOfTicketProps {
  readonly ticketId: string
  readonly questions?: readonly ProjectQuestion[]
  readonly onOpen: (id: string) => void
}

/** The questions whose answers an item of a tracker waits for, and what was decided. Without any there is nothing. */
export const QuestionsOfTicket: FC<QuestionsOfTicketProps> = ({ ticketId, questions = [], onOpen }) => {
  const its = questions.filter(({ details }) => details.waiting.includes(ticketId))
  return (
    its.length > 0 && (
      <ul aria-label="Questions" className={styles.list}>
        {its.map(({ id, details, decision }) => (
          <li key={id}>
            <Button className={styles.row} onPress={() => onOpen(id)}>
              <span className={styles.sign} data-is={decision ? 'decided' : 'open'}>
                <Icon name={decision ? 'done' : 'question'} />
              </span>
              <span className={styles.words}>
                <span className={styles.note}>{decision ? 'Decided' : 'Waits for an answer'}</span>
                <span>{details.question}</span>
                {decision && <span className={styles.answer}>{decision.says.answer}</span>}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    )
  )
}
