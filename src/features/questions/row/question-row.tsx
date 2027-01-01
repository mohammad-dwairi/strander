import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import { LabelPills } from '@components/labels'
import type { ProjectQuestion } from '@ipc/types/project-question'
import type { TicketOfQuestion } from '../ticket-of-question'
import { QuestionNotes } from './question-notes'
import styles from './question-row.module.css'

export interface QuestionRowProps {
  readonly question: ProjectQuestion
  readonly tickets: ReadonlyMap<string, TicketOfQuestion>
  readonly now: Date
  /** Whether it stands in a panel, where there is room for one thing to say of it. */
  readonly isInPanel?: boolean
  readonly isOpen?: boolean
  readonly onOpen: (id: string) => void
}

const signOf = ({ decision, suggestion }: ProjectQuestion) =>
  decision ? 'decided' : suggestion ? 'suggested' : undefined

/** A question in a list: what it asks, and what was decided, what is suggested or what waits for it. */
export const QuestionRow: FC<QuestionRowProps> = (props) => {
  const { question, isInPanel, isOpen, onOpen } = props
  const { id, details, decision } = question
  return (
    <li>
      <Button
        className={styles.row}
        data-in-panel={isInPanel || undefined}
        aria-current={isOpen || undefined}
        onPress={() => onOpen(id)}
      >
        <span className={styles.sign} data-is={signOf(question)}>
          <Icon name={decision ? 'done' : 'question'} />
        </span>
        <span className={styles.words}>
          <span className={decision ? undefined : styles.question}>{details.question}</span>
          {decision && <span className={styles.answer}>{decision.says.answer}</span>}
          <QuestionNotes {...props} />
        </span>
        {details.labels.length > 0 && !(isInPanel && decision) && (
          <span className={styles.labels}>
            <LabelPills labels={details.labels} />
          </span>
        )}
      </Button>
    </li>
  )
}
