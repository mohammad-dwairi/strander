import type { FC } from 'react'

import { ContextMenu, MenuItem, MenuLine, MenuSection } from '@components/controls'
import { alwaysStays, partNames, type PartSize, partSizes, type PlacedPart } from '@records/workspace'

interface PartMenuProps {
  readonly part: PlacedPart
  readonly at: { readonly x: number; readonly y: number }
  readonly onSize: (size: PartSize) => void
  readonly onTakeOff: () => void
  /** Begins to arrange the page, or nothing while it is. */
  readonly onArrange?: () => void
  readonly onClose: () => void
}

/** What the right button offers on a part. */
export const PartMenu: FC<PartMenuProps> = ({ part: { id, size }, at, onSize, onTakeOff, onArrange, onClose }) => (
  <ContextMenu label={`Actions for ${partNames[id]}`} at={at} onClose={onClose}>
    <MenuSection title={partNames[id]}>
      {partSizes.map((one) => (
        <MenuItem
          key={one}
          name={one[0].toUpperCase() + one.slice(1)}
          isCurrent={one === size}
          onAction={() => onSize(one)}
        />
      ))}
    </MenuSection>
    {(onArrange || !alwaysStays(id)) && <MenuLine />}
    {!alwaysStays(id) && <MenuItem name="Take off this page" onAction={onTakeOff} />}
    {onArrange && <MenuItem name="Arrange this page…" onAction={onArrange} />}
  </ContextMenu>
)
