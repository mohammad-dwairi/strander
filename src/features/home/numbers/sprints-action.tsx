import type { FC } from 'react'

import type { PartSize } from '@records/workspace'
import { Legend } from './legend'

interface SprintsActionProps {
  readonly size: PartSize
}

/** What the lines of the sprints are, beside the title. A small part has none. */
export const SprintsAction: FC<SprintsActionProps> = ({ size }) =>
  size !== 'small' && <Legend isOfLines names={['Left', 'Steady pace']} />
