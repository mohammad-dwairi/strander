import type { FC } from 'react'
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'

import { IconButton, MenuItem, MoreMenu } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CodeFiles, PlaceOfWorktree } from '@records/codebase'
import { type HistoryView, useAllowWorktrees, useGitTasks } from '@records/git'
import { GitError } from '../problem'
import { CommitsView } from './commits-view'
import styles from './history-panel.module.css'
import { WorktreesView } from './worktrees-view'

export interface HistoryPanelProps {
  readonly codebase: CodebaseOfProject
  /** Whether the person lets Strander read the worktrees of the repository. */
  readonly readsWorktrees: boolean
  readonly files: CodeFiles
  readonly view: HistoryView
  readonly onView: (view: HistoryView) => void
  readonly now: Date
  /** Shows what a commit changed in a file. */
  readonly onOpen: (commit: string, path: string) => void
  /** Shows what was changed in a file of a worktree. */
  readonly onOpenInWorktree: (worktree: PlaceOfWorktree, path: string) => void
  /** Asks what a new pull request of the checked-out branch says, where these are turned on. */
  readonly onCreatePull?: () => void
  readonly onHide: () => void
}

/** The commits of a codebase, or the worktrees of its repository. */
export const HistoryPanel: FC<HistoryPanelProps> = ({
  codebase,
  readsWorktrees,
  files,
  view,
  onView,
  now,
  onOpen,
  onOpenInWorktree,
  onCreatePull,
  onHide
}) => {
  const tasks = useGitTasks(codebase, files)
  const allow = useAllowWorktrees(codebase)
  const hasWorktrees = view.hasWorktrees ?? false
  return (
    <section aria-label="Git" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Git</h2>
        <ToggleButtonGroup
          aria-label="View"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[hasWorktrees ? 'worktrees' : 'commits']}
          onSelectionChange={(keys) => onView({ ...view, hasWorktrees: keys.has('worktrees') })}
          className={styles.views}
        >
          <ToggleButton id="commits" className={styles.view}>
            Commits
          </ToggleButton>
          <ToggleButton id="worktrees" className={styles.view}>
            Worktrees
          </ToggleButton>
        </ToggleButtonGroup>
        <p role="status" className={styles.doing}>
          {tasks.current?.do === 'fetch' && 'Fetching'}
        </p>
        {!hasWorktrees && (
          <IconButton
            icon="fetch"
            label="Fetch"
            isPending={tasks.current?.do === 'fetch'}
            isDisabled={tasks.current !== undefined && tasks.current.do !== 'fetch'}
            onPress={() => void tasks.run({ do: 'fetch' })}
          />
        )}
        {hasWorktrees && readsWorktrees && (
          <MoreMenu>
            <MenuItem name="Stop reading worktrees" onAction={() => allow.mutate(false)} />
          </MoreMenu>
        )}
        <IconButton icon="minus" label="Hide Git" onPress={onHide} />
      </header>
      {allow.error && (
        <div className={styles.problem}>
          <GitError error={allow.error} />
        </div>
      )}
      {hasWorktrees ? (
        <WorktreesView
          codebase={codebase}
          isAllowed={readsWorktrees}
          view={view}
          onView={onView}
          now={now}
          onOpen={onOpenInWorktree}
        />
      ) : (
        <CommitsView
          codebase={codebase}
          tasks={tasks}
          view={view}
          onView={onView}
          now={now}
          onOpen={onOpen}
          onCreatePull={onCreatePull}
        />
      )}
    </section>
  )
}
