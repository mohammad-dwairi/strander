import type { FC } from 'react'

import { Button, Buttons } from '@components/controls'
import type { GitHubProblemProps } from './github-problem'

export const Steps: FC<Omit<GitHubProblemProps, 'error'>> = ({ onAgain, onTerminal }) => (
  <Buttons>
    <Button onPress={onAgain}>Look again</Button>
    <Button kind="primary" onPress={onTerminal}>
      Open the terminal
    </Button>
  </Buttons>
)
