import type { FC } from 'react'
import { Button, TreeItem, TreeItemContent } from 'react-aria-components'

import { Icon } from '@components/controls'
import { choose, type CommitDraft, isChosen } from '@records/git'
import styles from '../git.module.css'
import { Check } from './check'
import { FileRow } from './file-row'
import type { Group } from './groups'

export interface GroupRowProps {
  readonly group: Group
  readonly isOpen: boolean
  readonly draft: CommitDraft
  readonly onDraft: (draft: CommitDraft) => void
}

/** A group of changed files with its files. */
export const GroupRow: FC<GroupRowProps> = ({ group: { id, title, changes }, isOpen, draft, onDraft }) => {
  const count = changes.filter((change) => isChosen(draft, change)).length
  return (
    <TreeItem id={id} textValue={title} hasChildItems className={styles.row}>
      <TreeItemContent>
        <Button slot="chevron" className={styles.chevron}>
          <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
        </Button>
        {id !== 'conflicts/' && (
          <Check
            label={`Commit all: ${title}`}
            isSelected={count === changes.length}
            isIndeterminate={count > 0 && count < changes.length}
            onChange={(is) => onDraft(choose(draft, changes, is))}
          />
        )}
        <span className={styles.group}>{title}</span>
        <span className={styles.folder}>{changes.length === 1 ? '1 file' : `${changes.length} files`}</span>
      </TreeItemContent>
      {changes.map((change) => (
        <FileRow key={change.path} change={change} draft={draft} onDraft={onDraft} />
      ))}
    </TreeItem>
  )
}
