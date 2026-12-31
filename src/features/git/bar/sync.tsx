import type { FC } from 'react'

import { Button } from '@components/controls'
import { ThinLine } from '@components/motion'
import type { GitState } from '@ipc/types/git-state'
import type { GitTask, GitTasks } from '@records/git'
import { count } from '@records/words'
import styles from './branch-box.module.css'
import { Count } from './count'
import { HowItStands } from './how-it-stands'
import { taskWords } from './words'

interface SyncProps {
  readonly state: GitState
  readonly tasks: GitTasks
}

/** What is right to do now with a branch that has a commit. */
const nextOf = ({ upstream, ahead, behind }: GitState) => {
  if (!upstream) {
    return { name: 'Push', label: 'Push', task: { do: 'push' } } as const
  }
  const pull = `Pull ${count(behind, 'commit')} from ${upstream}`
  const push = `${count(ahead, 'commit')} to ${upstream}`
  if (ahead > 0 && behind > 0) {
    return { name: 'Pull and push', label: `Pull and push ${push}`, task: { do: 'pull-push', kind: 'usual' } } as const
  }
  return ahead > 0
    ? ({ name: 'Push', label: `Push ${push}`, task: { do: 'push' } } as const)
    : behind > 0
      ? ({ name: 'Pull', label: pull, task: { do: 'pull', kind: 'usual' } } as const)
      : undefined
}

/** How the branch stands to its remote, with the one button for what is right to do now. */
export const Sync: FC<SyncProps> = ({ state, tasks }) => {
  const { head, branch, ahead, behind } = state
  const run = (task: GitTask) => () => void tasks.run(task)
  const next = head && branch ? nextOf(state) : undefined
  const isBusy = tasks.current !== undefined
  return (
    <div className={styles.sync}>
      {isBusy && <ThinLine at="top" />}
      <p role="status" className={styles.doing}>
        {tasks.current && taskWords(tasks.current, state)}
      </p>
      {!isBusy && (
        <>
          {behind > 0 && <Count icon="pull" count={behind} />}
          {ahead > 0 && <Count icon="push" count={ahead} />}
          <HowItStands state={state} />
          {next ? (
            <Button kind="primary" aria-label={next.label} onPress={run(next.task)}>
              {next.name}
            </Button>
          ) : (
            <Button kind="quiet" onPress={run({ do: 'fetch' })}>
              Fetch
            </Button>
          )}
        </>
      )}
    </div>
  )
}
