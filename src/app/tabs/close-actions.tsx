import type { FC } from 'react'

import { Icon, MenuItem, MenuLine } from '@components/controls'
import type { Tab } from './tab'

export interface CloseActionsProps {
  readonly tabs: readonly Tab[]
  /** The tab that the menu is of. */
  readonly tab: Tab
  readonly isOpen: boolean
  readonly onClose: (ids: readonly string[]) => void
}

/** What closes a tab, or those around it. */
export const CloseActions: FC<CloseActionsProps> = ({ tabs, tab, isOpen, onClose }) => {
  const ids = tabs.map(({ id }) => id)
  const at = ids.indexOf(tab.id)
  const several = [
    ['Close other tabs', ids.filter((id) => id !== tab.id)],
    ['Close all tabs', ids],
    ['Close tabs to the left', ids.slice(0, at)],
    ['Close tabs to the right', ids.slice(at + 1)]
  ] as const
  return (
    <>
      <MenuItem
        icon={<Icon name="close" />}
        name="Close"
        keysOf={isOpen ? 'closeTab' : undefined}
        onAction={() => onClose([tab.id])}
      />
      {several.map(([name, closed]) => (
        <MenuItem
          key={name}
          icon={<Icon name="close" />}
          name={name}
          isDisabled={closed.length === 0}
          onAction={() => onClose(closed)}
        />
      ))}
      <MenuLine />
    </>
  )
}
