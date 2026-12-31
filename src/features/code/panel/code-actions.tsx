import type { FC } from 'react'

import { IconButton, Menu } from '@components/controls'
import type { CodePanelProps } from './code-panel'
import { NewCodeItems } from './new-code-items'

interface CodeActionsProps extends Pick<CodePanelProps, 'onCreate' | 'onFind' | 'openPath'> {
  /** Brings the open file into sight. */
  readonly onShowOpen: () => void
  readonly onCollapse: () => void
}

/** What can be done with the files of the open codebase. */
export const CodeActions: FC<CodeActionsProps> = ({ onCreate, onFind, openPath, onShowOpen, onCollapse }) => (
  <>
    <Menu label="New" trigger={<IconButton icon="plus" label="New file or folder" />}>
      <NewCodeItems folder="" onCreate={onCreate} />
    </Menu>
    <IconButton icon="find" label="Find text in the code" keysOf="findInCode" onPress={onFind} />
    <IconButton icon="target" label="Show the open file" isDisabled={openPath === undefined} onPress={onShowOpen} />
    <IconButton icon="collapse" label="Collapse all" onPress={onCollapse} />
  </>
)
