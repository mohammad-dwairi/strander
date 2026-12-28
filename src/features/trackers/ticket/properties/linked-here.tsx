import type { FC } from 'react'

import { detailsStyles as details, LinkedItems, LinkPicker } from '@features/items'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { LinkedPulls } from '@records/pull-request'
import { PullOfTicket } from './pull-of-ticket'

export interface LinkedHereProps {
  /** The plans, documents and canvases of the project. */
  readonly items: readonly ItemSummary[]
  /** The ids of the ones that are linked, once they are read. */
  readonly linkedIds?: readonly string[]
  readonly pullRequests: TicketSummary['pullRequests']
  readonly pulls: LinkedPulls
  readonly onLink: (itemId: string, isLinked: boolean) => void
  readonly onUnlinkPull: (linkId: string) => void
  readonly onOpenItem: (id: string) => void
}

/** The plans, documents, canvases and pull requests that a ticket is linked to. */
export const LinkedHere: FC<LinkedHereProps> = ({
  items,
  linkedIds,
  pullRequests,
  pulls,
  onLink,
  onUnlinkPull,
  onOpenItem
}) => {
  const linkable = items.filter((item) => item.kind !== 'scratch')
  const linked = linkable.filter((item) => linkedIds?.includes(item.id))
  const others = linkable.filter((item) => !linked.includes(item))
  return (
    <section aria-label="Linked here">
      <h3 className={details.label}>Linked here</h3>
      {linked.length > 0 && <LinkedItems items={linked} onOpen={onOpenItem} onRemove={(id) => onLink(id, false)} />}
      {pullRequests.length > 0 && (
        <ul aria-label="Pull requests" className={details.list}>
          {pullRequests.map((link) => (
            <PullOfTicket key={link.id} link={link} pulls={pulls} onUnlink={() => onUnlinkPull(link.id)} />
          ))}
        </ul>
      )}
      {others.length > 0 ? (
        <LinkPicker label="Link a plan, document or canvas" items={others} onPick={(id) => onLink(id, true)} />
      ) : (
        linked.length + pullRequests.length === 0 && (
          <p className={details.nothing}>There is no plan, document or canvas here to link to yet.</p>
        )
      )}
    </section>
  )
}
