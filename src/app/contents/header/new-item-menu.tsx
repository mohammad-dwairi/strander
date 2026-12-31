import type { FC, ReactNode } from 'react'

import { Menu, MenuItem } from '@components/controls'
import { createdKinds, KindIcon, newWords } from '@records/item'
import type { Listed } from '../lists'

export interface NewItemMenuProps {
  /** The button that opens it. */
  readonly trigger: ReactNode
  /** What cannot be created now. */
  readonly blocked: readonly Listed[]
  /** Whether it is a project, which alone has tours. */
  readonly isInProject: boolean
  readonly onCreate: (what: Listed) => void
}

/** The kinds of items that can be created there, at a button of a page. */
export const NewItemMenu: FC<NewItemMenuProps> = ({ trigger, blocked, isInProject, onCreate }) => (
  <Menu label="New item" trigger={trigger}>
    {createdKinds(isInProject).map((kind) => (
      <MenuItem
        key={kind}
        icon={<KindIcon kind={kind} />}
        name={`New ${newWords(kind)}`}
        isDisabled={blocked.includes(kind)}
        onAction={() => onCreate(kind)}
      />
    ))}
  </Menu>
)
