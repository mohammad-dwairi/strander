import type { FC } from 'react'
import { ListBox, ListLayout, Virtualizer } from 'react-aria-components'

import { ROW_HEIGHT, treeStyles } from '@components/lists'
import type { CommitRead } from '@ipc/types/commit-read'
import type { GitChange } from '@ipc/types/git-change'
import { count } from '@records/words'
import { ChangedFile } from '../changed-file'
import styles from './history-panel.module.css'

interface FilesProps {
  readonly read: CommitRead
  readonly onOpen: (path: string) => void
}

export const Files: FC<FilesProps> = ({ read: { changes, isCut, commit }, onOpen }) => (
  <>
    <h3 className={styles.count}>
      {isCut ? `The first ${changes.length} files changed` : `${count(changes.length, 'file')} changed`}
    </h3>
    {commit.parents.length > 1 && <p className={styles.merge}>Merge commit, compared with its first parent.</p>}
    <div className={styles.files}>
      <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
        <ListBox
          aria-label="Files of the commit"
          items={changes.map((change) => ({ ...change, id: change.path }))}
          className={treeStyles.list}
          onAction={(path) => onOpen(String(path))}
        >
          {(change: GitChange) => <ChangedFile change={change} />}
        </ListBox>
      </Virtualizer>
    </div>
  </>
)
