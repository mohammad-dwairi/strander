import type { FC } from 'react'

import { ContextMenu, MenuItem } from '@components/controls'
import { alwaysStays, type PartId, partNames } from '@records/workspace'

interface PartMenuProps {
  readonly id: PartId
  readonly at: { readonly x: number; readonly y: number }
  readonly onTakeOff: () => void
  /** Begins to arrange the page, or nothing while it is. */
  readonly onArrange?: () => void
  readonly onClose: () => void
}

/** What the right button offers on a part. */
export const PartMenu: FC<PartMenuProps> = ({ id, at, onTakeOff, onArrange, onClose }) => (
  <ContextMenu label={`Actions for ${partNames[id]}`} at={at} onClose={onClose}>
    {!alwaysStays(id) && <MenuItem name="Take off this page" onAction={onTakeOff} />}
    {onArrange && <MenuItem name="Arrange this page…" onAction={onArrange} />}
  </ContextMenu>
)
