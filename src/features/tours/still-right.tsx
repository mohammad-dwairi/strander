import type { FC } from 'react'

import type { LineRange } from '@components/code'
import { Button } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { TourStep } from '@ipc/types/tour-step'
import { useCommitOf } from '@records/git'
import styles from './steps.module.css'

export interface StillRightProps {
  readonly codebase: CodebaseOfProject
  readonly path: string
  readonly now: LineRange
  readonly onStillRight: (changed: Partial<TourStep>) => void
}

/** Says that a step is right about its lines as they are now. They are counted in the last commit from then on. */
export const StillRight: FC<StillRightProps> = ({ codebase, path, now, onStillRight }) => {
  const commit = useCommitOf(codebase, path)
  if (commit === undefined) {
    return null
  }
  return (
    <div className={styles.right}>
      {commit === null ? (
        <span className={styles.later}>Not committed yet</span>
      ) : (
        <Button onPress={() => onStillRight({ lines: { from: now.from, to: now.to }, commit })}>
          The text is still right
        </Button>
      )}
    </div>
  )
}
