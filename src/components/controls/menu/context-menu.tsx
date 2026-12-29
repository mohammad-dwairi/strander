import type { FC, ReactNode } from 'react'
import { Button, Menu as AriaMenu, MenuTrigger, Popover } from 'react-aria-components'

import styles from './menu.module.css'

export interface ContextMenuProps {
  /** What the menu lists. */
  readonly label: string
  /** Where its corner is, in the window. */
  readonly at: { readonly x: number; readonly y: number }
  readonly onClose: () => void
  readonly children: ReactNode
}

/** A list of actions beside the pointer, for a press with the right button. */
export const ContextMenu: FC<ContextMenuProps> = ({ label, at, onClose, children }) => (
  <MenuTrigger isOpen onOpenChange={onClose}>
    <Button excludeFromTabOrder aria-label={label} className={styles.corner} style={{ left: at.x, top: at.y }} />
    <Popover
      className={styles.popover}
      // At the right of the pointer, or at its left where the window ends. Never under it, so that letting go of the button
      // chooses nothing: near the bottom it only moves up.
      placement="right top"
      offset={2}
    >
      <AriaMenu aria-label={label} className={styles.menu} autoFocus="first">
        {children}
      </AriaMenu>
    </Popover>
  </MenuTrigger>
)
