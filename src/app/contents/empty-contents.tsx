import type { FC } from 'react'

import { Nothing, OutlineRow } from '@components/nothing'
import type { Folder } from '@ipc/types/folder'
import type { Workspace } from '@ipc/types/workspace'
import styles from './contents.module.css'

export interface EmptyContentsProps {
  /** The workspace that these are the contents of, or nothing for a project. */
  readonly workspace?: Workspace
  /** Nothing until they are read. */
  readonly folders?: readonly Folder[]
  /** How many items there are. */
  readonly count: number
  /** Opens the menu of what can be created. */
  readonly onNew: () => void
}

const sentenceOf = (workspace?: Workspace) => {
  if (!workspace) {
    return 'Documents and canvases are listed here. Folders keep them in order.'
  }
  return workspace.isPersonal
    ? 'What belongs to none of your projects is listed here.'
    : `What belongs to all of ${workspace.name} is listed here.`
}

/** What stands below the first row while nobody has put anything here. */
export const EmptyContents: FC<EmptyContentsProps> = ({ workspace, folders, count, onNew }) =>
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
        {sentenceOf(workspace)}
      </Nothing>
    </div>
  )
