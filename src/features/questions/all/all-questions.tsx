import { type FC, useState } from 'react'

import { Banner, FindField, IconButton } from '@components/controls'
import { Nothing } from '@components/nothing'
import type { CommandError } from '@ipc/types/command-error'
import type { ProjectQuestion } from '@ipc/types/project-question'
import { fits, openFirst, type QuestionsView, stillPressed } from '@records/question'
import { errorWords } from '@records/words'
import { LabelFilter } from '../filter'
import { QuestionRow } from '../row'
import type { TicketOfQuestion } from '../ticket-of-question'
import styles from './all-questions.module.css'

export interface AllQuestionsProps {
  /** Nothing until they are read. */
  readonly questions?: readonly ProjectQuestion[]
  readonly error: CommandError | null
  readonly onRetry: () => void
  readonly tickets: ReadonlyMap<string, TicketOfQuestion>
  readonly now: Date
  readonly onAsk: () => void
  readonly onOpen: (id: string) => void
}

/** Every question of a project on a page, found by its labels and by typing. */
export const AllQuestions: FC<AllQuestionsProps> = ({ questions, error, onRetry, tickets, now, onAsk, onOpen }) => {
  const [labels, setLabels] = useState<readonly string[]>([])
  const [find, setFind] = useState('')
  const all = questions ?? []
  const view: QuestionsView = { labels: stillPressed(all, labels), find }
  const { open, decided } = openFirst(all.filter((question) => fits(question, view)))
  const isNothingFound = all.length > 0 && open.length + decided.length === 0
  const list = (label: string, some: readonly ProjectQuestion[]) => (
    <ul aria-label={label} className={styles.list}>
      {some.map((question) => (
        <QuestionRow key={question.id} question={question} tickets={tickets} now={now} onOpen={onOpen} />
      ))}
    </ul>
  )
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Questions</h1>
        {all.length > 0 && (
          <div className={styles.find}>
            <FindField label="Find a question" value={find} onChange={setFind} />
          </div>
        )}
      </header>
      {error && <Banner onRetry={onRetry}>{errorWords(error)}</Banner>}
      <LabelFilter questions={all} view={view} onLabels={setLabels} />
      {questions?.length === 0 && (
        <Nothing isPage title="No questions yet" action={{ name: 'Ask a question', onPress: onAsk }}>
          What is not decided yet. AI apps see what is open, ask here too, and go by what you decide.
        </Nothing>
      )}
      {all.length > 0 && !isNothingFound && (
        <section>
          <div className={styles.head}>
            <h2 className={styles.heading}>Open</h2>
            <IconButton icon="plus" label="Ask a question" onPress={onAsk} />
          </div>
          {open.length > 0 ? (
            list('Open questions', open)
          ) : (
            <p className={styles.none}>
              {view.labels.length > 0 || find.trim() ? 'No open question fits.' : 'Nothing is open.'}
            </p>
          )}
        </section>
      )}
      {isNothingFound && <p className={styles.none}>No question fits.</p>}
      {decided.length > 0 && (
        <section>
          <div className={styles.head}>
            <h2 className={styles.heading}>Decided</h2>
          </div>
          {list('Decided questions', decided)}
        </section>
      )}
    </div>
  )
}
