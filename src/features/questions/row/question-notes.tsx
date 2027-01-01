import type { FC } from 'react'

import type { ProjectQuestion } from '@ipc/types/project-question'
import { nearMoment } from '@records/words'
import { askedWords, suggestedWords, waitsWords } from '../question-words'
import type { QuestionRowProps } from './question-row'
import styles from './question-row.module.css'

type QuestionNotesProps = Pick<QuestionRowProps, 'question' | 'tickets' | 'now' | 'isInPanel'>

/** What is said of an open question, the most important last: in a panel there is room for that one alone. */
const notesOf = (question: ProjectQuestion, { tickets, now }: QuestionNotesProps) =>
  [askedWords(question, now), waitsWords(question, tickets)].filter((note) => note !== undefined)

/** Who asked, what waits, and what is suggested, or when it was decided. */
export const QuestionNotes: FC<QuestionNotesProps> = (props) => {
  const { question, now, isInPanel } = props
  const { decision } = question
  if (decision) {
    return !isInPanel && <span className={styles.notes}>{`Decided ${nearMoment(decision.at, now)}`}</span>
  }
  const suggested = suggestedWords(question)
  const notes = isInPanel ? (suggested ? [] : notesOf(question, props).slice(-1)) : notesOf(question, props)
  return (
    <>
      {notes.length > 0 && (
        <span className={styles.notes}>
          {notes.map((note) => (
            <span key={note}>{note}</span>
          ))}
        </span>
      )}
      {suggested && <span className={styles.suggested}>{suggested}</span>}
    </>
  )
}
