import type { FC } from 'react'

import { ContextMenu } from '@components/controls'
import { ticketActions, type TicketActionsProps } from './ticket-actions'

export interface TicketMenuProps extends TicketActionsProps {
  readonly at: { readonly x: number; readonly y: number }
  readonly onClose: () => void
}

/** The menu of a ticket on the board or in the backlog, beside the pointer. */
export const TicketMenu: FC<TicketMenuProps> = ({ at, onClose, ...actions }) => (
  <ContextMenu label={`Menu of ${actions.work.keyOf(actions.ticket)}`} at={at} onClose={onClose}>
    {ticketActions(actions)}
  </ContextMenu>
)
