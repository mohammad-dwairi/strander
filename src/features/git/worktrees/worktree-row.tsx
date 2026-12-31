import type { FC } from 'react'
import { ListBoxItem } from 'react-aria-components'

import { Icon } from '@components/controls'
import { treeStyles } from '@components/lists'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { GitState } from '@ipc/types/git-state'
import type { Worktree } from '@ipc/types/worktree'
import { nameOf } from '@records/codebase'
import { headWords, useWorktree } from '@records/git'
import { momentWords } from '@records/words'
import styles from '../history/history-panel.module.css'

interface WorktreeRowProps {
  readonly codebase: CodebaseOfProject
  readonly worktree: Worktree
  readonly isRead: boolean
  readonly now: Date
}

const changedWords = ({ changes, isCut }: GitState) =>
  changes.length > 0 ? `${changes.length}${isCut ? '+' : ''} changed` : 'As committed'

export const WorktreeRow: FC<WorktreeRowProps> = ({ codebase, worktree, isRead, now }) => {
  const { id, folder, commit, isLinked, isLocked, isGone } = worktree
  // Only the rows in sight are drawn, so only these are read.
  const { data } = useWorktree(codebase, isRead && !isGone ? id : undefined)
  const count = data?.changes.length ?? 0
  const about = [isLinked && 'Linked folder', isLocked && 'Locked'].filter((words) => words !== false)
  return (
    <ListBoxItem
      id={id}
      textValue={`${headWords(worktree)}, ${nameOf(folder)}`}
      className={`${treeStyles.row} ${styles.commit}`}
    >
      <span className={styles.branch}>
        <Icon name="branch" />
        <span className={styles.subject}>{headWords(worktree)}</span>
      </span>
      <span className={styles.place}>{nameOf(folder)}</span>
      <span className={styles.labels}>
        {about.map((words) => (
          <span key={words} className={styles.name}>
            <span>{words}</span>
          </span>
        ))}
      </span>
      <span className={styles.last}>{commit?.subject}</span>
      <span className={styles.changed} data-change={isGone ? 'removed' : count > 0 ? 'modified' : undefined}>
        {isGone ? 'Folder is gone' : data && changedWords(data)}
      </span>
      <span className={styles.time}>{commit?.authoredAt && momentWords(commit.authoredAt, now)}</span>
    </ListBoxItem>
  )
}
