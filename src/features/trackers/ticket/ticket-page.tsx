import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Banner, MoreMenu } from '@components/controls'
import { KindMark, useTicketTask } from '@records/tracker'
import { errorWords } from '@records/words'
import { ticketActions } from '../ticket-menu'
import { TicketBody } from './body'
import type { OfTicket } from './of-ticket'
import styles from './ticket-views.module.css'

export interface TicketPageProps extends OfTicket {
  readonly onOpenTracker: () => void
  readonly onDelete: () => void
}

/** A ticket as a page of its own. Its properties are in the details beside it. */
export const TicketPage: FC<TicketPageProps> = ({ onOpenTracker, onDelete, ...of }) => {
  const { work, summary, tracker, onOpen } = of
  const task = useTicketTask(tracker)
  const whole = summary.kind === 'subtask' ? work.ticket(summary.parentId) : undefined
  return (
    <article className={styles.page}>
      <div className={styles.path}>
        <KindMark kind={summary.kind} />
        <span className="selectable">{work.keyOf(summary)}</span>
        {whole ? 'of' : 'in'}
        <Button className={styles.up} onPress={() => (whole ? onOpen(whole.id) : onOpenTracker())}>
          {whole ? `${work.keyOf(whole)} ${whole.title}` : work.tracker.details.name}
        </Button>
        <span className={styles.more}>
          <MoreMenu>
            {ticketActions({
              work,
              ticket: summary,
              onArrange: (property) => task.mutate({ id: summary.id, do: 'arrange', properties: [property] }),
              onDelete
            })}
          </MoreMenu>
        </span>
      </div>
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
      <TicketBody {...of} />
    </article>
  )
}
