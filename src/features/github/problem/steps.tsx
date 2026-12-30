import type { FC } from 'react'

import { Button } from '@components/controls'
import styles from '../github.module.css'
import type { GitHubProblemProps } from './github-problem'

export const Steps: FC<Omit<GitHubProblemProps, 'error'>> = ({ onAgain, onTerminal }) => (
  <div className={styles.steps}>
    <Button kind="primary" onPress={onAgain}>
      Look again
    </Button>
    <Button onPress={onTerminal}>Open the terminal</Button>
  </div>
)
