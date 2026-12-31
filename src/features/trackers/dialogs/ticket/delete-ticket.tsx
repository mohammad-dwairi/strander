import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { TrackerAt } from '@ipc/types/tracker-at'
import { useDeleteTicket, type Work } from '@records/tracker'
import { count, errorWords } from '@records/words'

export interface DeleteTicketProps {
  readonly at: TrackerAt
  readonly work: Work
  readonly ticket: TicketSummary
  readonly onDeleted: () => void
  readonly onClose: () => void
}

/** Asks before a ticket goes for good, and says what goes with it and what stays. */
export const DeleteTicket: FC<DeleteTicketProps> = ({ at, work, ticket, onDeleted, onClose }) => {
  const remove = useDeleteTicket()
  const parts = work.partsOf(ticket).length
  const isEpic = ticket.kind === 'epic'
  return (
    <Dialog
      title={`Delete “${ticket.title}”?`}
      action={isEpic ? 'Delete epic' : 'Delete item'}
      kind="danger"
      isPending={remove.isPending}
      problem={errorWords(remove.error)}
      onSubmit={() =>
        remove.mutate({ tracker: at, id: ticket.id, revision: ticket.revision }, { onSuccess: onDeleted })
      }
      onClose={onClose}
    >
      <p>
        {work.keyOf(ticket)} is deleted with its comments and files
        {!isEpic && parts > 0 && ` and its ${count(parts, 'subtask')}`}.
        {isEpic && parts > 0 && ' Its items stay, without an epic.'} This can’t be undone.
      </p>
    </Dialog>
  )
}
