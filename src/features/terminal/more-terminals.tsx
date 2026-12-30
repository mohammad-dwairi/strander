import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { afterFocusReturns, Icon, Menu, MenuItem } from '@components/controls'
import type { OpenTerminal } from '@records/terminal'
import styles from './terminal-panel.module.css'

interface MoreTerminalsProps {
  /** The terminals whose tabs find no room in the row. */
  readonly terminals: readonly OpenTerminal[]
  /** Whether a program runs in one. */
  readonly isRunning: (terminal: OpenTerminal) => boolean
  readonly onOpen: (id: string) => void
}

/** The way to the terminals that find no room, which says how many they are. */
export const MoreTerminals: FC<MoreTerminalsProps> = ({ terminals, isRunning, onOpen }) => {
  const label = terminals.length === 1 ? '1 more terminal' : `${terminals.length} more terminals`
  return (
    <Menu
      label={label}
      trigger={
        <Button aria-label={label} className={styles.more}>
          +{terminals.length}
          <Icon name="chevron-down" />
        </Button>
      }
    >
      {terminals.map((one) => (
        <MenuItem
          key={one.id}
          id={one.id}
          icon={
            isRunning(one) ? (
              <span className={styles.sign}>
                <span className={styles.dot} />
              </span>
            ) : (
              <Icon name="terminal" />
            )
          }
          name={one.name}
          onAction={() => afterFocusReturns(() => onOpen(one.id))}
        />
      ))}
    </Menu>
  )
}
