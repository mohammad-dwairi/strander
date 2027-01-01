import { type FC, type ReactNode, useState } from 'react'
import { Button as AriaButton } from 'react-aria-components'

import { Banner, Icon, IconButton } from '@components/controls'
import { Nothing } from '@components/nothing'
import { Panel } from '@components/panel'
import type { CommandError } from '@ipc/types/command-error'
import type { ProjectQuestion } from '@ipc/types/project-question'
import { fits, openFirst, type QuestionsView, stillPressed } from '@records/question'
import { errorWords } from '@records/words'
import { LabelFilter } from '../filter'
import { QuestionRow } from '../row'
import type { TicketOfQuestion } from '../ticket-of-question'
import styles from './questions-panel.module.css'

export interface QuestionsPanelProps {
  /** Nothing until they are read. */
  readonly questions?: readonly ProjectQuestion[]
  readonly error: CommandError | null
  readonly onRetry: () => void
  readonly tickets: ReadonlyMap<string, TicketOfQuestion>
  readonly now: Date
  /** The question that has the page. */
  readonly openId?: string
  /** The question that is being asked, at the top. */
  readonly ask?: ReactNode
  readonly onAsk: () => void
  readonly onOpen: (id: string) => void
  readonly onShowAll: () => void
  readonly onHide: () => void
}

/** The questions of a project beside whatever is read: what is open, and folded below it what is decided. */
export const QuestionsPanel: FC<QuestionsPanelProps> = ({
  questions,
  error,
  onRetry,
  tickets,
  now,
  openId,
  ask,
  onAsk,
  onOpen,
  onShowAll,
  onHide
}) => {
  const [labels, setLabels] = useState<readonly string[]>([])
  const [isDecidedShown, setDecidedShown] = useState(false)
  const all = questions ?? []
  const view: QuestionsView = { labels: stillPressed(all, labels), find: '' }
  const { open, decided } = openFirst(all.filter((question) => fits(question, view)))
  const row = (question: ProjectQuestion) => (
    <QuestionRow
      key={question.id}
      isInPanel
      question={question}
      tickets={tickets}
      now={now}
      isOpen={question.id === openId}
      onOpen={onOpen}
    />
  )
  return (
    <Panel
      label="Questions"
      side="right"
      property="--width-questions"
      actions={
        <>
          <IconButton icon="plus" label="Ask a question" onPress={onAsk} />
          {all.length > 0 && <IconButton icon="open" label="Show all as a page" onPress={onShowAll} />}
        </>
      }
      hide={{ label: 'Hide questions', onPress: onHide }}
    >
      <div className={styles.filter}>
        <LabelFilter questions={all} view={view} onLabels={setLabels} />
      </div>
      <div className={styles.content}>
        {error && <Banner onRetry={onRetry}>{errorWords(error)}</Banner>}
        {ask}
        {questions?.length === 0 && !ask && (
          <Nothing title="No questions yet" action={{ name: 'Ask a question', onPress: onAsk }}>
            What is not decided yet. AI apps see what is open, ask here too, and go by what you decide.
          </Nothing>
        )}
        {open.length > 0 && (
          <ul aria-label="Open questions" className={styles.list}>
            {open.map(row)}
          </ul>
        )}
        {open.length === 0 && decided.length > 0 && <p className={styles.none}>Nothing is open.</p>}
        {decided.length > 0 && (
          <section aria-label="Decided questions" className={styles.decided}>
            <AriaButton
              aria-expanded={isDecidedShown}
              className={styles.fold}
              onPress={() => setDecidedShown(!isDecidedShown)}
            >
              <Icon name={isDecidedShown ? 'chevron-down' : 'chevron-right'} />
              Decided
            </AriaButton>
            {isDecidedShown && <ul className={styles.list}>{decided.map(row)}</ul>}
          </section>
        )}
      </div>
    </Panel>
  )
}
