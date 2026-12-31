import type { FC, KeyboardEvent } from 'react'
import { type Key, ListLayout, Tree, Virtualizer } from 'react-aria-components'

import { actionIn } from '@components/keymap'
import { ROW_HEIGHT, treeStyles } from '@components/lists'
import type { GitChange } from '@ipc/types/git-change'
import { choose, type CommitDraft, isChosen } from '@records/git'
import styles from '../git.module.css'
import { GroupRow } from './group-row'
import { type Group, groups } from './groups'
import type { ChosenRows } from './use-chosen-rows'

export interface ChangedFilesProps {
  readonly changes: readonly GitChange[]
  readonly shown: readonly Group[]
  readonly rows: ChosenRows
  /** The groups that are closed. */
  readonly closed: ReadonlySet<string>
  readonly onClosed: (closed: ReadonlySet<string>) => void
  readonly draft: CommitDraft
  readonly onDraft: (draft: CommitDraft) => void
  /** The way of the file whose changes are on screen. */
  readonly openPath?: string
  readonly onOpen: (path: string) => void
  readonly canRollBack: boolean
  readonly onRollBack: (changes: readonly GitChange[]) => void
}

/** The changed files below their groups. */
export const ChangedFiles: FC<ChangedFilesProps> = ({
  changes,
  shown,
  rows: { selected, setSelected, filesOf, chosen, toRollBack, toShow },
  closed,
  onClosed,
  draft,
  onDraft,
  openPath,
  onOpen,
  canRollBack,
  onRollBack
}) => {
  const select = (keys: Iterable<Key>) => {
    const next = new Set([...keys].map(String))
    setSelected(next)
    // While changes are on screen, they are those of the file that is selected.
    const [key] = next
    if (openPath !== undefined && next.size === 1 && filesOf(key)[0]?.path === key) {
      onOpen(key)
    }
  }
  const onKey = (event: KeyboardEvent) => {
    const action = actionIn('changes', event)
    const row = event.target as HTMLElement
    if (action === 'showDiff') {
      if (toShow) {
        onOpen(toShow.path)
      }
    } else if (action === 'rollback') {
      if (canRollBack) {
        onRollBack(toRollBack)
      }
    } else if (event.key === ' ' && row.role === 'row') {
      // The space bar says whether files go into the commit: those of the row, or of all that are selected with it.
      const key = row.dataset.key ?? ''
      const rows = selected.has(key) ? chosen : filesOf(key)
      if (rows.length > 0) {
        onDraft(choose(draft, rows, !rows.every((change) => isChosen(draft, change))))
      }
    } else {
      return
    }
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className={`${styles.rows} ${styles.changes}`} data-keys="changes" onKeyDownCapture={onKey}>
      <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
        <Tree
          aria-label="Changed files"
          className={treeStyles.list}
          selectionMode="multiple"
          selectionBehavior="replace"
          selectedKeys={selected}
          onSelectionChange={(keys) => select(keys === 'all' ? changes.map(({ path }) => path) : keys)}
          expandedKeys={shown.map(({ id }) => id).filter((id) => !closed.has(id))}
          onExpandedChange={(keys) => onClosed(new Set(groups.map(({ id }) => id).filter((id) => !keys.has(id))))}
          onAction={(key) => {
            const id = String(key)
            if (filesOf(id)[0]?.path === id) {
              onOpen(id)
            }
          }}
        >
          {shown.map((group) => (
            <GroupRow key={group.id} group={group} isOpen={!closed.has(group.id)} draft={draft} onDraft={onDraft} />
          ))}
        </Tree>
      </Virtualizer>
    </div>
  )
}
