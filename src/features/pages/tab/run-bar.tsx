import type { FC } from 'react'

import { Button } from '@components/controls'
import styles from './page-tab.module.css'

interface RunBarProps {
  readonly isRunning: boolean
  readonly onRun: () => void
  readonly onStop: () => void
}

/** Says that a page has code in it, which only the person starts. */
export const RunBar: FC<RunBarProps> = ({ isRunning, onRun, onStop }) => (
  <div className={styles.code}>
    <p>{isRunning ? 'The code of this page is running.' : 'This page has code in it.'}</p>
    <Button kind={isRunning ? 'secondary' : 'primary'} onPress={isRunning ? onStop : onRun}>
      {isRunning ? 'Stop' : 'Run'}
    </Button>
  </div>
)
