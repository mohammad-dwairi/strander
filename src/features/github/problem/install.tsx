import type { FC } from 'react'

import { Banner, Button } from '@components/controls'
import { useOpenGhPage } from '@records/pull-request'
import { errorWords } from '@records/words'
import styles from '../github.module.css'
import { Command } from './command'
import type { GitHubProblemProps } from './github-problem'
import { Steps } from './steps'

/** How to get `gh`, and how to sign in with it. */
export const Install: FC<Omit<GitHubProblemProps, 'error'>> = ({ onAgain, onTerminal }) => {
  const page = useOpenGhPage()
  return (
    <div className={styles.guide}>
      <div>
        <h3>Get gh to see pull requests</h3>
        <p className={styles.quiet}>
          Strander asks GitHub with gh, GitHub’s own command-line tool. Your key stays with gh, and Strander never sees
          it.
        </p>
      </div>
      <h4 data-step="1">Install gh</h4>
      <Command text="brew install gh" />
      <p className={`${styles.small} ${styles.inline}`}>
        Without Homebrew,{' '}
        <Button kind="quiet" onPress={() => page.mutate()}>
          download gh
        </Button>
        .
      </p>
      {page.error && <Banner>{errorWords(page.error)}</Banner>}
      <h4 data-step="2">Sign in</h4>
      <Command text="gh auth login" />
      <p className={styles.small}>It opens your browser and asks you there.</p>
      <Steps onAgain={onAgain} onTerminal={onTerminal} />
    </div>
  )
}
