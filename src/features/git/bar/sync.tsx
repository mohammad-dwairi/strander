import type { FC } from 'react'

import { Button, Icon } from '@components/controls'
import type { GitState } from '@ipc/types/git-state'
import type { GitTask, GitTasks } from '@records/git'
import styles from './branch-box.module.css'
import { Count } from './count'
import { commits, taskWords } from './words'

interface SyncProps {
  readonly state: GitState
  readonly tasks: GitTasks
}

/** What is right to do now with a branch that has a commit. */
const nextOf = ({ upstream, ahead, behind }: GitState) => {
  if (!upstream) {
    return { name: 'Push', label: 'Push', task: { do: 'push' } } as const
  }
  const pull = `Pull ${commits(behind)} from ${upstream}`
  const push = `${commits(ahead)} to ${upstream}`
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
  const { head, branch, upstream, ahead, behind } = state
  const run = (task: GitTask) => () => void tasks.run(task)
  const next = head && branch ? nextOf(state) : undefined
  const isBusy = tasks.current !== undefined
  return (
    <div className={styles.sync}>
      <p role="status" className={styles.doing}>
        {tasks.current && (
          <>
            <Icon name="working" />
            {taskWords(tasks.current, state)}
          </>
        )}
      </p>
      {!isBusy && (
        <>
          {behind > 0 && <Count icon="pull" count={behind} />}
          {ahead > 0 && <Count icon="push" count={ahead} />}
          {!head ? (
            <span className={styles.words}>No commits yet</span>
          ) : !branch ? (
            <span className={styles.words}>No branch is checked out</span>
          ) : !upstream ? (
            <span className={styles.words}>Only on this Mac</span>
          ) : ahead > 0 && behind > 0 ? (
            <span className={styles.words} />
          ) : next ? (
            <span className={styles.words}>{ahead > 0 ? 'to push' : 'to pull'}</span>
          ) : (
            <>
              <span className={styles.same}>
                <Icon name="check" />
              </span>
              <span className={styles.words}>Same as {upstream.split('/')[0]}</span>
            </>
          )}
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
