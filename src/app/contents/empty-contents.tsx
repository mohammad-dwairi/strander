import type { FC } from 'react'

import { Button } from '@components/controls'
import type { Folder } from '@ipc/types/folder'
import styles from './contents.module.css'

export interface EmptyContentsProps {
  /** Nothing until they are read. */
  readonly folders?: readonly Folder[]
  /** How many items there are. */
  readonly count: number
  /** Opens the menu of what can be created. */
  readonly onNew: () => void
}

/** What stands below the first row while nobody has put anything here. */
export const EmptyContents: FC<EmptyContentsProps> = ({ folders, count, onNew }) =>
  folders?.length === 0 &&
  count === 0 && (
    <div className={styles.nothing}>
      <p>Nothing here yet.</p>
      <Button kind="primary" icon="plus" onPress={onNew}>
        New item
      </Button>
    </div>
  )
