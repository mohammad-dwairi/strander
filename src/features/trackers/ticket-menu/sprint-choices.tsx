import type { FC } from 'react'

import { MenuItem } from '@components/controls'
import type { Work } from '@records/tracker'

export interface SprintChoicesProps {
  readonly work: Work
  /** The sprint that is chosen now, or nothing for the backlog. */
  readonly sprintId?: string
  /** Gets null for the backlog. */
  readonly onChoose: (sprintId: string | null) => void
}

/** Where a ticket can wait or be worked on: the backlog and every sprint that is not finished. */
export const SprintChoices: FC<SprintChoicesProps> = ({ work, sprintId, onChoose }) => (
  <>
    <MenuItem name="Backlog" isCurrent={sprintId === undefined} onAction={() => onChoose(null)} />
    {work.openSprints.map(({ id, number }) => (
      <MenuItem key={id} name={`Sprint ${number}`} isCurrent={id === sprintId} onAction={() => onChoose(id)} />
    ))}
  </>
)
