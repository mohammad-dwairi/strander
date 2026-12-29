import type { FC } from 'react'
import { TreeItem, TreeItemContent } from 'react-aria-components'

import type { GitChange } from '@ipc/types/git-change'
import { FileIcon, foldersTo, nameOf } from '@records/codebase'
import { changeWords, choose, colourOf, type CommitDraft, isChosen } from '@records/git'
import styles from '../git.module.css'
import { Check } from './check'

export interface FileRowProps {
  readonly change: GitChange
  readonly draft: CommitDraft
  readonly onDraft: (draft: CommitDraft) => void
}

/** A file that was changed, and whether it goes into the commit. */
export const FileRow: FC<FileRowProps> = ({ change, draft, onDraft }) => {
  const { path, kind } = change
  return (
    <TreeItem id={path} textValue={path} className={styles.row}>
      <TreeItemContent>
        <span className={styles.chevron} />
        {kind !== 'conflicted' && (
          <Check
            label={`Commit ${path}`}
            isSelected={isChosen(draft, change)}
            onChange={(is) => onDraft(choose(draft, [change], is))}
          />
        )}
        <FileIcon name={nameOf(path)} />
        <span className={styles.file} data-change={colourOf(kind)}>
          {nameOf(path)}
        </span>
        <span className={styles.folder}>{foldersTo(path).at(-1)}</span>
        <span className={styles.kind}>{changeWords[kind]}</span>
      </TreeItemContent>
    </TreeItem>
  )
}
