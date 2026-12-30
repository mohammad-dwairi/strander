import type { FC } from 'react'

import { ContextMenu, Icon, MenuItem, MenuLine } from '@components/controls'
import type { CodeTarget, NewCodePlace } from '../../dialogs'
import { NewCodeItems } from '../new-code-items'

export interface RowMenuProps {
  /** What it is about, in words. */
  readonly name: string
  readonly at: { readonly x: number; readonly y: number }
  /** The folder that something new goes into. */
  readonly folder: string
  /** What is renamed or deleted, or nothing for the codebase itself. */
  readonly targets?: readonly CodeTarget[]
  readonly onCreate: (place: NewCodePlace) => void
  readonly onRename: (target: CodeTarget) => void
  readonly onDelete: (targets: readonly CodeTarget[]) => void
  readonly onClose: () => void
}

/** What can be done with the rows of the code, or with the codebase below them. */
export const RowMenu: FC<RowMenuProps> = ({ name, at, folder, targets, onCreate, onRename, onDelete, onClose }) => (
  <ContextMenu label={`Actions for ${name}`} at={at} onClose={onClose}>
    <NewCodeItems folder={folder} onCreate={onCreate} />
    {targets && (
      <>
        <MenuLine />
        {targets.length === 1 && (
          <MenuItem
            icon={<Icon name="pencil" />}
            name="Rename…"
            keysOf="rename"
            onAction={() => onRename(targets[0])}
          />
        )}
        <MenuItem
          isDanger
          icon={<Icon name="trash" />}
          name={targets.length === 1 ? 'Delete…' : `Delete ${targets.length} items…`}
          keysOf="delete"
          onAction={() => onDelete(targets)}
        />
      </>
    )}
  </ContextMenu>
)
