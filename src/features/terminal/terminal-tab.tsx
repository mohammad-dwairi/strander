import type { FC } from 'react'
import { Button, VisuallyHidden } from 'react-aria-components'

import { Icon, tabStyles } from '@components/controls'
import type { OpenTerminal } from '@records/terminal'
import styles from './terminal-panel.module.css'

interface TerminalTabProps {
  readonly terminal: OpenTerminal
  readonly isOpen: boolean
  /** Whether a program runs in it. */
  readonly isRunning: boolean
  readonly onOpen: () => void
  readonly onClose: () => void
}

/** What the tab of a terminal has in it. */
export const TerminalTab: FC<TerminalTabProps> = ({ terminal: { name }, isOpen, isRunning, onOpen, onClose }) => (
  <>
    <Button aria-current={isOpen || undefined} className={styles.name} onPress={onOpen}>
      {isRunning && <span className={styles.dot} />}
      <span className={styles.words}>{name}</span>
      {isRunning && <VisuallyHidden>, a program runs in it</VisuallyHidden>}
    </Button>
    <Button aria-label={`Close ${name}`} className={`${tabStyles.close} ${styles.close}`} onPress={onClose}>
      <Icon name="close" />
    </Button>
  </>
)
