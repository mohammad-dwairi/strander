import type { FC } from 'react'

import { IconButton } from '@components/controls'
import type { GitTasks, useBranches } from '@records/git'
import { GitProblem } from '../problem'
import { BranchList } from './branch-list'
import styles from './history-panel.module.css'

interface BranchesColumnProps {
  readonly branches: ReturnType<typeof useBranches>['data']
  /** The branch that is checked out. */
  readonly current?: string | null
  readonly chosen: Parameters<typeof BranchList>[0]['chosen']
  readonly onChoose: Parameters<typeof BranchList>[0]['onChoose']
  readonly tasks: GitTasks
  readonly onNew: () => void
  readonly onCreatePull?: () => void
}

/** The branches of a codebase, and what can be done with them. */
export const BranchesColumn: FC<BranchesColumnProps> = ({
  branches,
  current,
  chosen,
  onChoose,
  tasks,
  onNew,
  onCreatePull
}) => {
  const isBusy = tasks.current !== undefined
  return (
    <section aria-label="Branches" className={styles.branches}>
      <header className={styles.top}>
        <h3 className={styles.label}>Branches</h3>
        <IconButton icon="fetch" label="Fetch" isDisabled={isBusy} onPress={() => void tasks.run({ do: 'fetch' })} />
        <IconButton icon="plus" label="New branch…" isDisabled={isBusy} onPress={onNew} />
        {onCreatePull && current && (
          <IconButton icon="pull-request" label="Create pull request…" isDisabled={isBusy} onPress={onCreatePull} />
        )}
      </header>
      {tasks.failed?.task.do === 'fetch' && (
        <div className={styles.problem}>
          <GitProblem tasks={tasks} />
        </div>
      )}
      <BranchList branches={branches} current={current} chosen={chosen} onChoose={onChoose} />
    </section>
  )
}
