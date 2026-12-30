import type { FC } from 'react'

import { Nothing, OutlineRow } from '@components/nothing'
import type { Folder } from '@ipc/types/folder'
import styles from './contents.module.css'

export interface EmptyContentsProps {
  /** The workspace that these are the contents of, or nothing for a project. */
  readonly workspaceName?: string
  /** Nothing until they are read. */
  readonly folders?: readonly Folder[]
  /** How many items there are. */
  readonly count: number
  /** Opens the menu of what can be created. */
  readonly onNew: () => void
}

/** What stands below the first row while nobody has put anything here. */
export const EmptyContents: FC<EmptyContentsProps> = ({ workspaceName, folders, count, onNew }) =>
  folders?.length === 0 &&
  count === 0 && (
    <div className={styles.nothing}>
      <Nothing
        outline={
          <>
            <OutlineRow width="62%" />
            <OutlineRow width="44%" />
            <OutlineRow width="70%" />
          </>
        }
        title="Nothing written yet"
        action={{ name: 'New item', onPress: onNew }}
      >
        {workspaceName === undefined
          ? 'Documents and canvases are listed here. Folders keep them in order.'
          : `What belongs to all of ${workspaceName} is listed here.`}
      </Nothing>
    </div>
  )
