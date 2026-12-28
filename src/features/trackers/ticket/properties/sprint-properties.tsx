import type { FC } from 'react'

import { MenuItem } from '@components/controls'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import { usualPoints, type Work } from '@records/tracker'
import { Choice } from './choice'

export interface SprintPropertiesProps {
  readonly work: Work
  readonly summary: TicketSummary
  readonly set: (...properties: TicketProperty[]) => void
}

/** The sprint that a ticket is in, and how much work it is. */
export const SprintProperties: FC<SprintPropertiesProps> = ({ work, summary, set }) => {
  const { points } = summary
  const sprint = work.sprintOf(summary)
  return (
    <>
      <Choice name="Sprint" value={sprint ? `Sprint ${sprint.number}` : 'Backlog'}>
        <MenuItem name="Backlog" isCurrent={!sprint} onAction={() => set({ name: 'sprint', value: null })} />
        {work.openSprints.map(({ id, number }) => (
          <MenuItem
            key={id}
            name={`Sprint ${number}`}
            isCurrent={id === sprint?.id}
            onAction={() => set({ name: 'sprint', value: id })}
          />
        ))}
      </Choice>
      <Choice name="Points" value={points ?? 'None'}>
        <MenuItem name="None" isCurrent={points === null} onAction={() => set({ name: 'points', value: null })} />
        {usualPoints.map((one) => (
          <MenuItem
            key={one}
            name={String(one)}
            isCurrent={one === points}
            onAction={() => set({ name: 'points', value: one })}
          />
        ))}
      </Choice>
    </>
  )
}
