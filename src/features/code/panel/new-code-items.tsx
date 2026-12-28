import type { FC } from 'react'

import { Icon, MenuItem } from '@components/controls'
import type { NewCodePlace } from '../dialogs'

export interface NewCodeItemsProps {
  /** The way of the folder that it goes into. */
  readonly folder: string
  readonly onCreate: (place: NewCodePlace) => void
}

/** What can be created in a folder of a codebase, as items of a menu. */
export const NewCodeItems: FC<NewCodeItemsProps> = ({ folder, onCreate }) => (
  <>
    <MenuItem icon={<Icon name="document" />} name="New file…" onAction={() => onCreate({ folder, isFolder: false })} />
    <MenuItem
      icon={<Icon name="folder-plus" />}
      name="New folder…"
      onAction={() => onCreate({ folder, isFolder: true })}
    />
  </>
)
