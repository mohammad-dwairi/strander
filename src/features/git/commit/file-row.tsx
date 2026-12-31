import type { FC } from 'react'
import { TreeItem, TreeItemContent } from 'react-aria-components'

import { Check } from '@components/controls'
import { treeStyles } from '@components/lists'
import type { GitChange } from '@ipc/types/git-change'
import { choose, type CommitDraft, isChosen } from '@records/git'
import { NameOfChange } from '../changed-file'

export interface FileRowProps {
  readonly change: GitChange
  readonly draft: CommitDraft
  readonly onDraft: (draft: CommitDraft) => void
}

/** A file that was changed, and whether it goes into the commit. */
export const FileRow: FC<FileRowProps> = ({ change, draft, onDraft }) => {
  const { path, kind } = change
  return (
    <TreeItem id={path} textValue={path} className={treeStyles.row}>
      <TreeItemContent>
        {kind !== 'conflicted' && (
          <Check
            label={`Commit ${path}`}
            isSelected={isChosen(draft, change)}
            onChange={(is) => onDraft(choose(draft, [change], is))}
          />
        )}
        <NameOfChange change={change} />
      </TreeItemContent>
    </TreeItem>
  )
}
