import type { FC } from 'react'

import type { LineRange } from '@components/code'
import { Button } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { TourCode } from '@ipc/types/tour-code'
import { useCommitOf } from '@records/git'

export interface StillRightProps {
  readonly codebase: CodebaseOfProject
  readonly path: string
  readonly now: LineRange
  readonly onStillRight: (changed: Pick<TourCode, 'lines' | 'commit'>) => void
}

/** Says that a step is right about its lines as they are now. They are counted in the last commit from then on. */
export const StillRight: FC<StillRightProps> = ({ codebase, path, now, onStillRight }) => {
  const commit = useCommitOf(codebase, path)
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
