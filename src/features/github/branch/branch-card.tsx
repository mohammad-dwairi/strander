import type { FC } from 'react'

import { Button } from '@components/controls'
import { GitProblem } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { GitState } from '@ipc/types/git-state'
import type { CodeFiles } from '@records/codebase'
import { type GitTask, useGitTasks } from '@records/git'
import { useBranchNow } from '@records/pull-request'
import styles from './branch-card.module.css'
import { canDo } from './can-do'

export interface BranchCardProps {
  readonly codebase: CodebaseOfProject
  /** What is checked out there. */
  readonly state: GitState
  readonly files: CodeFiles
  /** Whether the person writes a pull request of it right now. */
  readonly isWriting: boolean
  readonly onCreate: () => void
  readonly onOpen: (number: number) => void
}

const isPush = (task: GitTask | undefined) => task?.do === 'push' || task?.do === 'pull-push'

/** What the branch that is checked out can do: get a pull request, or lead to the one that it has. */
export const BranchCard: FC<BranchCardProps> = ({ codebase, state, files, isWriting, onCreate, onOpen }) => {
  const { data, error } = useBranchNow(codebase, state)
  const tasks = useGitTasks(codebase, files)
  // The list below says why GitHub cannot be asked.
  if (error && !data) {
    return null
  }
  const { words, action } = canDo(data)
  const isPushing = isPush(tasks.current)
  const act = () => {
    if (data?.is === 'open') {
      onOpen(data.number)
    } else if (data?.is === 'notPushed') {
      // It creates nothing by itself: the page opens, and the person reads it first.
      void tasks.run({ do: 'push' }).then((isDone) => isDone && onCreate())
    } else {
      onCreate()
    }
  }
  return (
    <div className={styles.place}>
      <section aria-label="Checked-out branch" className={styles.card}>
        <h3 className={styles.name} title={state.branch ?? undefined}>
          {state.branch ?? 'No branch is checked out'}
        </h3>
        <p role="status" className={styles.words}>
          {words}
        </p>
        {isWriting ? (
          <p className={styles.writing}>You are writing it now</p>
        ) : (
          action && (
            <Button
              kind={data?.is === 'open' ? 'secondary' : 'primary'}
              isPending={isPushing}
              isDisabled={tasks.current !== undefined && !isPushing}
              onPress={act}
            >
              {action}
            </Button>
          )
        )}
      </section>
      {isPush(tasks.failed?.task) && <GitProblem state={state} tasks={tasks} />}
    </div>
  )
}
