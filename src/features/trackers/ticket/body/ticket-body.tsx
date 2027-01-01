import type { FC, ReactNode } from 'react'
import { v7 as newId } from 'uuid'

import { Banner } from '@components/controls'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { TrackerAt } from '@ipc/types/tracker-at'
import { type TicketTask, type TicketWritings, useTicketTask, useTicketWriting, type Work } from '@records/tracker'
import { errorWords } from '@records/words'
import { Attachments } from './attachments'
import { Comments } from './comments'
import { Criteria } from './criteria'
import { EpicItems } from './epic-items'
import { Heading } from './heading'
import { Subtasks } from './subtasks'
import styles from './ticket-body.module.css'
import { TicketText } from './ticket-text'

export interface TicketBodyProps {
  readonly tracker: TrackerAt
  readonly work: Work
  readonly summary: TicketSummary
  readonly writings: TicketWritings
  readonly now: Date
  /** Whether it stands beside a board, where there is less room, with its properties under its text. */
  readonly isBeside?: boolean
  readonly properties?: ReactNode
  /** What it is linked to, which the details have beside a page. */
  readonly links?: ReactNode
  /** The questions whose answers it waits for. */
  readonly questionsOf: (id: string) => ReactNode
  readonly onOpen: (id: string) => void
}

/** What a ticket says: its title and its description, what makes it done, its parts, and what was said about it. */
export const TicketBody: FC<TicketBodyProps> = ({
  tracker,
  work,
  summary,
  writings,
  now,
  isBeside = false,
  properties,
  links,
  questionsOf,
  onOpen
}) => {
  const { id, kind } = summary
  const { ticket, writing, failure, onRetry } = useTicketWriting(tracker, id, writings)
  const task = useTicketTask(tracker)
  /** Does something, and says whether it could. */
  const run = (what: TicketTask, of = id) =>
    task.mutateAsync({ id: of, ...what }).then(
      () => true,
      () => false
    )
  const parts = work.partsOf(summary)

  return (
    <div className={styles.body} data-beside={isBeside || undefined}>
      {failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>}
      {writing && <TicketText id={id} draft={writing.draft} writings={writings} isBeside={isBeside} />}
      {questionsOf(id)}
      {properties}
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
      {ticket && kind !== 'epic' && <Criteria criteria={ticket.criteria} onTask={run} />}
      {kind === 'epic' && <EpicItems work={work} parts={parts} onOpen={onOpen} />}
      {kind !== 'epic' && kind !== 'subtask' && (
        <Subtasks
          work={work}
          parts={parts}
          onOpen={onOpen}
          onDone={(part, isDone) =>
            run(
              {
                do: 'arrange',
                properties: [
                  {
                    name: 'column',
                    value: work.columnFor(isDone ? 'done' : 'to-do').id
                  }
                ]
              },
              part.id
            )
          }
          onAdd={(title) => run({ do: 'create', start: { kind: 'subtask', title, partOf: id } }, newId())}
        />
      )}
      {links}
      {ticket && (
        <section aria-label="Attachments">
          <Heading>Attachments</Heading>
          <Attachments tracker={tracker} ticketId={id} attachments={ticket.attachments} />
        </section>
      )}
      {ticket && (
        <Comments
          id={id}
          comments={ticket.comments}
          writings={writings}
          now={now}
          isSending={task.isPending}
          onTask={run}
        />
      )}
    </div>
  )
}
