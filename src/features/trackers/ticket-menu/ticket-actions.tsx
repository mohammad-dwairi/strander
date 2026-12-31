import { Icon, MenuItem, MenuLine, Submenu } from '@components/controls'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import { isWork, priorities, PriorityMark, priorityWords, StateMark, type Work } from '@records/tracker'
import { SprintChoices } from './sprint-choices'

export interface TicketActionsProps {
  readonly work: Work
  readonly ticket: TicketSummary
  readonly onArrange: (property: TicketProperty) => void
  /** Nothing where it has its tab already. */
  readonly onOpenTab?: () => void
  readonly onDelete: () => void
}

/** What can be done with a ticket, for the menu of its card and for the one of its page. */
export const ticketActions = ({ work, ticket, onArrange, onOpenTab, onDelete }: TicketActionsProps) => {
  const isMoved = ticket.kind !== 'epic'
  const sprint = work.sprintOf(ticket)
  return (
    <>
      {onOpenTab && <MenuItem icon={<Icon name="grow" />} name="Open in a tab" onAction={onOpenTab} />}
      {onOpenTab && <MenuLine />}
      {isMoved && (
        <Submenu icon={<Icon name="tracker" />} name="Status">
          {work.columns.map((column) => (
            <MenuItem
              key={column.id}
              icon={<StateMark meaning={column.meaning} isFurther={work.isFurther(column)} />}
              name={column.name}
              isCurrent={column.id === ticket.columnId}
              onAction={() => onArrange({ name: 'column', value: column.id })}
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
              onAction={() => onArrange({ name: 'priority', value: priority })}
            />
          ))}
        </Submenu>
      )}
      {isWork(ticket) && work.tracker.details.usesSprints && (
        <Submenu icon={<Icon name="clock" />} name="Sprint">
          <SprintChoices work={work} sprintId={sprint?.id} onChoose={(value) => onArrange({ name: 'sprint', value })} />
        </Submenu>
      )}
      <MenuLine />
      <MenuItem isDanger icon={<Icon name="trash" />} name="Delete…" onAction={onDelete} />
    </>
  )
}
