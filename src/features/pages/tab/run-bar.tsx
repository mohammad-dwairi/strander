import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import { PageLine } from './page-line'
import styles from './page-tab.module.css'

/** How it is with the code of a page. `changed` is one that was stopped because the page is another one now. */
export type Run = 'still' | 'running' | 'changed' | CommandError

interface RunBarProps {
  readonly run: Run
  readonly onRun: () => void
  readonly onStop: () => void
}

/** Says that a page has code in it, which only the person starts, and what became of that. */
export const RunBar: FC<RunBarProps> = ({ run, onRun, onStop }) => {
  if (typeof run === 'object') {
    return (
      <PageLine
        isFailed
        icon={<Icon name="failed" />}
        title="The page could not run"
        about={errorWords(run)}
        action={{ name: 'Try again', onPress: onRun }}
      />
    )
  }
  if (run === 'running') {
    return (
      <PageLine
        icon={<span className={styles.dot} />}
        title="The code of this page is running"
        action={{ name: 'Stop', onPress: onStop }}
      />
    )
  }
  return run === 'changed' ? (
    <PageLine
      icon={<Icon name="info" />}
      title="Stopped: the page changed"
      about="Press Run to start what is there now."
      action={{ name: 'Run', kind: 'primary', onPress: onRun }}
    />
  ) : (
    <PageLine
      icon={<Icon name="code" />}
      title="This page has code"
      about="It can’t reach the internet, your files or anything else in Strander."
      action={{ name: 'Run', kind: 'primary', onPress: onRun }}
    />
  )
}
