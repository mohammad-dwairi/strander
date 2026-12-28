import type { FC } from 'react'

import type { Pin } from '@ipc/types/pin'
import { KindIcon } from '@records/item'
import { TrackerIcon } from '@records/tracker'

interface PinnedIconProps {
  readonly pin: Pin
}

export const PinnedIcon: FC<PinnedIconProps> = ({ pin: { kind } }) =>
  kind === 'tracker' ? <TrackerIcon /> : <KindIcon kind={kind} />
