import type { FC } from 'react'

import { Banner, IconButton, MoreMenu } from '@components/controls'
import { KindMark, useTicketTask } from '@records/tracker'
import { errorWords } from '@records/words'
import { ticketActions } from '../ticket-menu'
import { TicketBody } from './body'
import type { OfTicket } from './of-ticket'
import { LinkedHere, type LinkedHereProps, TicketProperties } from './properties'
import styles from './ticket-views.module.css'

export interface TicketBesideProps extends OfTicket, Omit<LinkedHereProps, 'isBeside'> {
  readonly onOpenTab: () => void
  readonly onDelete: () => void
  readonly onClose: () => void
}

/** A ticket in a panel beside the board, so that both are in sight. */
export const TicketBeside: FC<TicketBesideProps> = ({
  items,
  onOpenItem,
  pulls,
  onOpenTab,
  onDelete,
  onClose,
  ...of
}) => {
  const { work, summary, tracker, now, onOpen } = of
  const key = work.keyOf(summary)
  const task = useTicketTask(tracker)
  return (
    <section aria-label={key} className={styles.beside}>
      <header className={styles.header}>
        <KindMark kind={summary.kind} />
        <h2 className={`selectable ${styles.key}`}>{key}</h2>
        <IconButton icon="grow" label="Open in a tab" onPress={onOpenTab} />
        <MoreMenu>
          {ticketActions({
            work,
            ticket: summary,
            onArrange: (property) => task.mutate({ id: summary.id, do: 'arrange', properties: [property] }),
            onDelete
          })}
        </MoreMenu>
        <IconButton icon="close" label="Close" onPress={onClose} />
      </header>
      <div className={styles.content}>
        {task.error && <Banner>{errorWords(task.error)}</Banner>}
        <TicketBody
          key={summary.id}
          {...of}
          isBeside
          properties={
            <div className={styles.properties}>
              <TicketProperties {...{ tracker, work, summary, now, onOpen }} />
            </div>
          }
          links={<LinkedHere {...{ tracker, summary, items, pulls, onOpenItem }} isBeside />}
        />
      </div>
    </section>
  )
}
