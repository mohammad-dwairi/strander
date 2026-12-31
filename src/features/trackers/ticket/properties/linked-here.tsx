import type { FC } from 'react'

import { Banner } from '@components/controls'
import { detailsStyles as details, ItemPicker, LinkedItems } from '@features/items'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { TrackerAt } from '@ipc/types/tracker-at'
import type { LinkedPulls } from '@records/pull-request'
import { useTicket, useTicketTask } from '@records/tracker'
import { errorWords } from '@records/words'
import { Heading } from '../body'
import { PullOfTicket } from './pull-of-ticket'
import styles from './ticket-properties.module.css'

export interface LinkedHereProps {
  readonly tracker: TrackerAt
  readonly summary: TicketSummary
  /** The items of the project. */
  readonly items: readonly ItemSummary[]
  readonly pulls: LinkedPulls
  readonly onOpenItem: (id: string) => void
  /** Whether it stands in the ticket beside a board, as parts of it. Else it is in the details. */
  readonly isBeside?: boolean
}

/** The items and pull requests that a ticket is linked to. */
export const LinkedHere: FC<LinkedHereProps> = ({ tracker, summary, items, pulls, onOpenItem, isBeside }) => {
  const { id, pullRequests } = summary
  const { data: ticket } = useTicket(tracker, id)
  const task = useTicketTask(tracker)
  const link = (itemId: string, isLinked: boolean) => task.mutate({ id, do: 'link', itemId, isLinked })
  const linkable = items.filter((item) => item.kind !== 'scratch')
  const linked = linkable.filter((item) => ticket?.linked.includes(item.id))
  const others = linkable.filter((item) => !linked.includes(item))
  const pullList = pullRequests.length > 0 && (
    <ul aria-label="Pull requests" className={details.list}>
      {pullRequests.map((one) => (
        <PullOfTicket
          key={one.id}
          link={one}
          pulls={pulls}
          onUnlink={() => task.mutate({ id, do: 'unlink-pull-request', linkId: one.id })}
        />
      ))}
    </ul>
  )
  return (
    <>
      {isBeside && pullList && (
        <section aria-label="Pull requests" className={styles.links}>
          <Heading>Pull requests</Heading>
          {pullList}
        </section>
      )}
      <section aria-label="Linked here" className={styles.links}>
        {isBeside ? <Heading>Linked here</Heading> : <h3 className={details.label}>Linked here</h3>}
        {linked.length > 0 && <LinkedItems items={linked} onOpen={onOpenItem} onRemove={(id) => link(id, false)} />}
        {!isBeside && pullList}
        {others.length > 0 ? (
          <ItemPicker label="Link a document, canvas, or page" items={others} onPick={(id) => link(id, true)} />
        ) : (
          linked.length + pullRequests.length === 0 && (
            <p className={details.nothing}>There is no document, canvas, or page here to link to yet.</p>
          )
        )}
        {task.error && <Banner>{errorWords(task.error)}</Banner>}
      </section>
    </>
  )
}
