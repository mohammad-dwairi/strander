import { type FC, type ReactNode, useState } from 'react'
import { Button } from 'react-aria-components'

import { IconButton } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { GitState } from '@ipc/types/git-state'
import type { CodeFiles } from '@records/codebase'
import { type ChangeColour, countsOf, useGitTasks } from '@records/git'
import styles from '../git.module.css'
import { GitProblem } from '../problem'
import { AllBranches } from './all-branches'
import { BranchMenu } from './branch-menu'
import { NewBranch } from './new-branch'

/** What the bar offers of the pull requests of a codebase, where these are turned on. */
export interface PullRequestOffer {
  /** Asks what a new one of the checked-out branch says. */
  readonly onCreate: () => void
  /** What comes after a push. */
  readonly afterPush: (pushedAt: number, onDismiss: () => void) => ReactNode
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
  const isBusy = tasks.current !== undefined
  const counts = countsOf(state.changes)
  const { branch, upstream, ahead, behind } = state
  const name = checkedOut(state)
  return (
    <div className={styles.bar}>
      <div className={styles.controls}>
        <BranchMenu
          codebase={codebase}
          current={branch}
          name={name}
          tasks={tasks}
          onAll={() => setDialog('all')}
          onNew={() => setDialog('new')}
          onCreatePull={branch ? pulls?.onCreate : undefined}
        />
        <IconButton
          icon="pull"
          label={['Pull', commits(behind), upstream && `from ${upstream}`].filter(Boolean).join(' ')}
          count={behind || undefined}
          keysOf="pull"
          isDisabled={isBusy}
          onPress={() => void tasks.run({ do: 'pull', kind: 'usual' })}
        />
        <IconButton
          icon="push"
          label={['Push', commits(ahead), upstream && `to ${upstream}`].filter(Boolean).join(' ')}
          count={ahead || undefined}
          keysOf="push"
          isDisabled={isBusy}
          onPress={() => void tasks.run({ do: 'push' })}
        />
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
      <p role="status" className={styles.doing}>
        {tasks.current && doing[tasks.current.do]}
      </p>
      <GitProblem tasks={tasks} />
      {tasks.pushedAt !== undefined && pulls?.afterPush(tasks.pushedAt, tasks.dismiss)}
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

const countWords = (colour: ChangeColour, count: number) =>
  colour === 'conflicted'
    ? `merge ${count === 1 ? 'conflict' : 'conflicts'}`
    : colour === 'removed'
      ? 'deleted'
      : colour

const commits = (count: number) => count > 0 && (count === 1 ? '1 commit' : `${count} commits`)

const doing = {
  commit: 'Committing…',
  rollback: 'Rolling back…',
  switch: 'Checking out…',
  create: 'Creating the branch…',
  fetch: 'Fetching…',
  pull: 'Pulling…',
  push: 'Pushing…'
}

export interface BranchesProps {
  readonly codebase: CodebaseOfProject
  readonly current: string | null
}
