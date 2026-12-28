import { ContextMenu } from "../../../components/controls";
import { TicketActions, type TicketActionsProps } from "./ticket-actions";

export interface TicketMenuProps extends TicketActionsProps {
  readonly at: { readonly x: number; readonly y: number };
  readonly onClose: () => void;
}

/** The menu of a ticket on the board or in the backlog, beside the pointer. */
export function TicketMenu({ at, onClose, ...actions }: TicketMenuProps) {
  return (
    <ContextMenu
      label={`Menu of ${actions.work.keyOf(actions.ticket)}`}
      at={at}
      onClose={onClose}
    >
      {TicketActions(actions)}
    </ContextMenu>
  );
}
