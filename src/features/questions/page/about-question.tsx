import type { FC } from 'react'
import { Button as AriaButton } from 'react-aria-components'

import { Button } from '@components/controls'
import { FindMenu } from '@components/lists'
import { Markdown } from '@components/markdown'
import type { QuestionDetails } from '@ipc/types/question-details'
import { KindMark } from '@records/tracker'
import type { TicketOfQuestion } from '../ticket-of-question'
import styles from './question-page.module.css'

export interface AboutQuestionProps {
  readonly details: QuestionDetails
  readonly tickets: ReadonlyMap<string, TicketOfQuestion>
  readonly isDecided: boolean
  readonly onOpenTicket: (ticket: TicketOfQuestion) => void
  /** Changes which items wait for the answer, for as long as there is none. */
  readonly onWaiting?: (ids: readonly string[]) => void
}

const stateWords = ({ isDone }: TicketOfQuestion, isDecided: boolean) => {
  if (isDone) {
    return 'Done'
  }
  return isDecided ? 'Can begin now' : 'Waits for the answer'
}

/** What one should know to answer a question, and what cannot begin before that. */
export const AboutQuestion: FC<AboutQuestionProps> = ({ details, tickets, isDecided, onOpenTicket, onWaiting }) => {
  const { context, waiting } = details
  const known = waiting.flatMap((id) => tickets.get(id) ?? [])
  const rows = [...tickets.values()]
    .filter(({ id, isDone }) => !isDone || waiting.includes(id))
    .map(({ id, key, title, kind }) => ({
      id,
      name: `${key} ${title}`,
      icon: <KindMark kind={kind} />,
      isCurrent: waiting.includes(id)
    }))
  const canChange = onWaiting !== undefined && rows.length > 0
  return (
    <>
      {context && (
        <div className={`selectable ${styles.context}`}>
          <Markdown text={context} level={3} />
        </div>
      )}
      {(known.length > 0 || canChange) && (
        <div className={styles.tickets}>
          {known.map((ticket) => (
            <AriaButton key={ticket.id} className={styles.ticket} onPress={() => onOpenTicket(ticket)}>
              <KindMark kind={ticket.kind} />
              <span className={styles.key}>{ticket.key}</span>
              <span className={styles.name}>{ticket.title}</span>
              <span className={styles.state}>{stateWords(ticket, isDecided)}</span>
            </AriaButton>
          ))}
          {canChange && (
            <FindMenu
              label="What waits for the answer"
              placement="bottom start"
              trigger={
                <Button kind="quiet" icon="plus">
                  What waits for the answer
                </Button>
              }
              rows={rows}
              onPick={(id) =>
                onWaiting(waiting.includes(id) ? waiting.filter((other) => other !== id) : [...waiting, id])
              }
            />
          )}
        </div>
      )}
    </>
  )
}
