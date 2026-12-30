import { type FC, useState } from 'react'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { Commit } from '@ipc/types/commit'
import type { GitState } from '@ipc/types/git-state'
import {
  type GitTasks,
  type HistoryView,
  shortHash,
  useBranches,
  useFreshCommits,
  useGitState,
  useSettled
} from '@records/git'
import { NewBranch } from '../bar'
import { BranchesColumn } from './branches-column'
import { CommitDetails } from './commit-details'
import { CommitList } from './commit-list'
import styles from './history-panel.module.css'
import { NoCommits } from './no-commits'

export interface CommitsViewProps {
  readonly codebase: CodebaseOfProject
  readonly tasks: GitTasks
  readonly view: HistoryView
  readonly onView: (view: HistoryView) => void
  readonly now: Date
  /** Shows what a commit changed in a file. */
  readonly onOpen: (commit: string, path: string) => void
  readonly onCreatePull?: () => void
}

/** What a new branch starts at: a commit, or what is checked out. */
const startWords = (commit: Commit | null, state?: GitState | null) => {
  if (commit) {
    return `${shortHash(commit.id)}, “${commit.subject}”`
  }
  return state?.branch ?? (state?.head ? shortHash(state.head) : 'No branch')
}

/** The branches of a codebase, their commits, and what each of these changed. */
export const CommitsView: FC<CommitsViewProps> = ({ codebase, tasks, view, onView, now, onOpen, onCreatePull }) => {
  const { data: state } = useGitState(codebase)
  const branches = useBranches(codebase, true)
  useFreshCommits(codebase.id, branches.data, state?.head)
  /** The commit where a new branch starts, or null for what is checked out, while its name is asked for. */
  const [newAt, setNewAt] = useState<Commit | null>()
  const commit = useSettled(view.commit, 80)
  const isNew = state?.head === null && branches.data?.length === 0
  const isBusy = tasks.current !== undefined
  return (
    <>
      <div className={styles.columns}>
        <BranchesColumn
          branches={branches.data}
          current={state?.branch}
          chosen={view.branch}
          onChoose={(branch) => onView({ ...view, branch })}
          tasks={tasks}
          onNew={() => setNewAt(null)}
          onCreatePull={onCreatePull}
        />
        {isNew ? (
          <NoCommits />
        ) : (
          <>
            <CommitList
              codebase={codebase}
              view={view}
              current={state?.branch}
              now={now}
              onView={onView}
              onNewBranch={isBusy ? undefined : setNewAt}
            />
            <CommitDetails codebase={codebase} commit={view.commit && commit} now={now} onOpen={onOpen} />
          </>
        )}
      </div>
      {newAt !== undefined && (
        <NewBranch at={newAt?.id} from={startWords(newAt, state)} tasks={tasks} onClose={() => setNewAt(undefined)} />
      )}
    </>
  )
}
