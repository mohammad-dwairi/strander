import type { FC } from 'react'

import type { LineRange } from '@components/code'
import { Button } from '@components/controls'
import type { TourCode } from '@ipc/types/tour-code'
import { useCommitOf } from '@records/git'
import type { StopThere } from './stop'

export interface StillRightProps {
  readonly stop: StopThere
  readonly now: LineRange
  readonly onStillRight: (changed: Pick<TourCode, 'lines' | 'commit'>) => void
}

/** Says that a step is right about its lines as they are now. They are counted in the last commit from then on. */
export const StillRight: FC<StillRightProps> = ({ stop: { codebase, path, change }, now, onStillRight }) => {
  const own = useCommitOf(codebase, path)
  const commit = change ? change.commit : own
  if (commit === undefined) {
    return null
  }
  return commit === null ? (
    <span>Not committed yet</span>
  ) : (
    <Button onPress={() => onStillRight({ lines: { from: now.from, to: now.to }, commit })}>
      The text is still right
    </Button>
  )
}
