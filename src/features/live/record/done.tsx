import type { FC } from 'react'

import type { partsOfTracker } from './tracker-parts'

/** How much of a tracker, or of its sprint, is done. One without tickets says nothing. */
export const Done: FC<{ readonly parts?: ReturnType<typeof partsOfTracker> }> = ({ parts }) =>
  parts &&
  parts.count > 0 && (
    <span>
      {parts.done} of {parts.count} done
    </span>
  )
