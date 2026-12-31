import type { FC } from 'react'
import { ListBoxItem } from 'react-aria-components'

import { treeStyles } from '@components/lists'
import type { GitChange } from '@ipc/types/git-change'
import { changeWords } from '@records/git'
import styles from '../history/history-panel.module.css'
import { NameOfChange } from './name-of-change'

interface ChangedFileProps {
  readonly change: GitChange
}

/** A row of a list of files, with what happened to the file. */
export const ChangedFile: FC<ChangedFileProps> = ({ change }) => (
  <ListBoxItem
    id={change.path}
    textValue={`${change.path}, ${changeWords[change.kind]}`}
    className={`${treeStyles.row} ${styles.fileRow}`}
  >
    <NameOfChange change={change} />
  </ListBoxItem>
)
