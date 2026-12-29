import type { FC } from 'react'

import { MenuItem } from '@components/controls'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import { priorities, PriorityMark, priorityWords } from '@records/tracker'
import { Choice } from './choice'
import { Mark } from './mark'

export interface PriorityPropertyProps {
  readonly priority: TicketSummary['priority']
  readonly set: (...properties: TicketProperty[]) => void
}

/** How much a ticket matters. */
export const PriorityProperty: FC<PriorityPropertyProps> = ({ priority, set }) => (
  <Choice
    name="Priority"
    value={
      <>
        <Mark>
          <PriorityMark priority={priority} />
        </Mark>
        {priorityWords[priority]}
      </>
    }
  >
    {priorities.map((one) => (
      <MenuItem
        key={one}
        icon={<PriorityMark priority={one} />}
        name={priorityWords[one]}
        isCurrent={one === priority}
        onAction={() => set({ name: 'priority', value: one })}
      />
    ))}
  </Choice>
)
