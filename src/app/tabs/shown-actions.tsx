import type { FC } from 'react'

import { copyWords } from '@components/clipboard'
import { Icon, MenuItem, MenuLine } from '@components/controls'
import type { Tab } from './tab'

export interface ShownActionsProps {
  readonly tab: Tab
  readonly isOpen: boolean
  readonly onPresent: () => void
}

/** What is done with what a tab shows: a document or a tour is presented, and of a file its path is copied. */
export const ShownActions: FC<ShownActionsProps> = ({ tab: { canPresent, path }, isOpen, onPresent }) => (
  <>
    {canPresent && (
      <>
        <MenuItem
          icon={<Icon name="present" />}
          name="Present"
          keysOf={isOpen ? 'present' : undefined}
          onAction={onPresent}
        />
        <MenuLine />
      </>
    )}
    {path && (
      <>
        <MenuItem icon={<Icon name="copy" />} name="Copy path" onAction={() => copyWords(path.full)} />
        {path.short !== undefined && (
          <MenuItem
            icon={<Icon name="copy" />}
            name="Copy path in the codebase"
            onAction={() => copyWords(path.short!)}
          />
        )}
        <MenuLine />
      </>
    )}
  </>
)
