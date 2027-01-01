import type { FC } from 'react'

import { Button } from '@components/controls'
import { Part } from '@components/lists'
import type { ProjectQuestion } from '@ipc/types/project-question'
import { openFirst } from '@records/question'
import { QuestionRow } from '../row'
import type { TicketOfQuestion } from '../ticket-of-question'
import styles from './open-questions.module.css'

export interface OpenQuestionsProps {
  readonly questions?: readonly ProjectQuestion[]
  readonly tickets: ReadonlyMap<string, TicketOfQuestion>
  readonly now: Date
  readonly onOpen: (id: string) => void
  readonly onShowAll: () => void
}

/** How many of them stand on the page. */
const SHOWN = 3

/** The questions of a project that wait for the person most, on its home page. Nothing is drawn while none is open. */
export const OpenQuestions: FC<OpenQuestionsProps> = ({ questions = [], tickets, now, onOpen, onShowAll }) => {
  const { open } = openFirst(questions)
  return (
    open.length > 0 && (
      <Part
        title="Open questions"
        actions={
          <Button kind="quiet" onPress={onShowAll}>
            All questions
          </Button>
        }
      >
        <ul aria-label="Open questions" className={styles.list}>
          {open.slice(0, SHOWN).map((question) => (
            <QuestionRow key={question.id} question={question} tickets={tickets} now={now} onOpen={onOpen} />
          ))}
        </ul>
      </Part>
    )
  )
}
