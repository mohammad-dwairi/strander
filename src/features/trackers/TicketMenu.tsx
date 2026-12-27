import { Icon } from "../../components/Icon";
import {
  ContextMenu,
  MenuItem,
  MenuLine,
  Submenu,
} from "../../components/Menu";
import type { TicketProperty } from "../../ipc/types/TicketProperty";
import type { TicketSummary } from "../../ipc/types/TicketSummary";
import { PriorityMark } from "./Marks";
import { isWork, priorities, priorityWords, type Work } from "./work";

export interface TicketActionsProps {
  readonly work: Work;
  readonly ticket: TicketSummary;
  readonly onArrange: (properties: readonly TicketProperty[]) => void;
  /** Nothing where it has its tab already. */
  readonly onOpenTab?: () => void;
  readonly onDelete: () => void;
}

/** What can be done with a ticket, for the menu of its card and for the one of its page. */
export function TicketActions({
  work,
  ticket,
  onArrange,
  onOpenTab,
  onDelete,
}: TicketActionsProps) {
  const isMoved = ticket.kind !== "epic";
  const sprint = work.sprintOf(ticket);
  return (
    <>
      {onOpenTab && (
        <MenuItem
          icon={<Icon name="open" />}
          name="Open in a tab"
          onAction={onOpenTab}
        />
      )}
      {onOpenTab && <MenuLine />}
      {isMoved && (
        <Submenu icon={<Icon name="tracker" />} name="Status">
          {work.columns.map(({ id, name }) => (
            <MenuItem
              key={id}
              name={name}
              isCurrent={id === ticket.columnId}
              onAction={() => onArrange([{ name: "column", value: id }])}
            />
          ))}
        </Submenu>
      )}
      {isMoved && (
        <Submenu icon={<Icon name="sort" />} name="Priority">
          {priorities.map((priority) => (
            <MenuItem
              key={priority}
              icon={<PriorityMark priority={priority} />}
              name={priorityWords[priority]}
              isCurrent={priority === ticket.priority}
              onAction={() =>
                onArrange([{ name: "priority", value: priority }])
              }
            />
          ))}
        </Submenu>
      )}
      {isWork(ticket) && work.tracker.details.usesSprints && (
        <Submenu icon={<Icon name="clock" />} name="Sprint">
          {work.openSprints.map(({ id, number }) => (
            <MenuItem
              key={id}
              name={`Sprint ${number}`}
              isCurrent={id === sprint?.id}
              onAction={() => onArrange([{ name: "sprint", value: id }])}
            />
          ))}
          <MenuItem
            name="Backlog"
            isCurrent={!sprint}
            onAction={() => onArrange([{ name: "sprint", value: null }])}
          />
        </Submenu>
      )}
      <MenuItem
        icon={<Icon name="trash" />}
        name="Delete…"
        onAction={onDelete}
      />
    </>
  );
}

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
