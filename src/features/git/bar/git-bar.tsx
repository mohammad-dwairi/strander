import { type FC, type ReactNode, useState } from 'react'
import { Button } from 'react-aria-components'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { GitState } from '@ipc/types/git-state'
import type { CodeFiles } from '@records/codebase'
import { countsOf, countWords, useGitTasks } from '@records/git'
import styles from '../git.module.css'
import { GitProblem } from '../problem'
import { AfterTask } from './after-task'
import { AllBranches } from './all-branches'
import box from './branch-box.module.css'
import { BranchMenu } from './branch-menu'
import { NewBranch } from './new-branch'
import { Sync } from './sync'

/** What the bar offers of the pull requests of a codebase, where these are turned on. */
export interface PullRequestOffer {
  /** Asks what a new one of the checked-out branch says. */
  readonly onCreate: () => void
  /** What comes after a push, of which `title` says how many commits it had. */
  readonly afterPush: (title: string, pushedAt: number, onDismiss: () => void) => ReactNode
}

export interface GitBarProps {
  readonly codebase: CodebaseOfProject
  readonly state: GitState
  readonly files: CodeFiles
  /** Shows what was changed, to commit it. Without it, that is on screen already. */
  readonly onCommit?: () => void
  readonly pulls?: PullRequestOffer
}

/** What is checked out, in words. */
const checkedOut = ({ branch, head }: GitState) => branch ?? head?.slice(0, 7) ?? 'No branch'

/** The branch of a codebase, what goes to and comes from its remote, and how much was changed since the last commit. */
export const GitBar: FC<GitBarProps> = ({ codebase, state, files, onCommit, pulls }) => {
  const tasks = useGitTasks(codebase, files)
  const [dialog, setDialog] = useState<'new' | 'all'>()
  const counts = countsOf(state.changes)
  const { branch } = state
  const name = checkedOut(state)
  return (
    <div className={styles.bar}>
      <div className={box.box}>
        <BranchMenu
          codebase={codebase}
          current={branch}
          name={name}
          tasks={tasks}
          onAll={() => setDialog('all')}
          onNew={() => setDialog('new')}
          onCreatePull={branch ? pulls?.onCreate : undefined}
        />
        <Sync state={state} tasks={tasks} />
      </div>
      {onCommit && counts.length > 0 && (
        <Button className={styles.counts} onPress={onCommit}>
          {counts.map(({ colour, count }) => (
            <span key={colour} data-change={colour}>
              {count} {countWords(colour, count)}
            </span>
          ))}
        </Button>
      )}
      <GitProblem state={state} tasks={tasks} />
      <AfterTask state={state} tasks={tasks} pulls={pulls} />
      {dialog === 'new' && <NewBranch from={name} tasks={tasks} onClose={() => setDialog(undefined)} />}
      {dialog === 'all' && (
        <AllBranches
          codebase={codebase}
          current={branch}
          onPick={(name) => {
            setDialog(undefined)
            if (name !== branch) {
              void tasks.run({ do: 'switch', name })
            }
          }}
          onClose={() => setDialog(undefined)}
        />
      )}
    </div>
  )
}

export interface BranchesProps {
  readonly codebase: CodebaseOfProject
  readonly current: string | null
}
