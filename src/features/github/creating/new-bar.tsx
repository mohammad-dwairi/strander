import type { FC } from 'react'

import { Button, Icon } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { PullRequestStart } from '@ipc/types/pull-request-start'
import { AddedLines } from '../lines'
import { Into } from './into'
import styles from './new-pull-request.module.css'
import { sizeWords, sumOf } from './size-words'

interface NewBarProps {
  readonly codebase: CodebaseOfProject
  readonly branch: string | null
  /** Nothing until GitHub answered. */
  readonly start?: PullRequestStart
  /** What is on its way to GitHub right now. */
  readonly sending?: 'draft' | 'ready'
  /** Whether something else has to end first. */
  readonly isBusy: boolean
  readonly onInto: (into: string) => void
  readonly onPush: () => void
  readonly onOpen: (number: number) => void
  readonly onCreate: (isDraft: boolean) => void
}

/** Which branch goes into which one, how much that is, and what can be done now. */
export const NewBar: FC<NewBarProps> = ({
  codebase,
  branch,
  start,
  sending,
  isBusy,
  onInto,
  onPush,
  onOpen,
  onCreate
}) => {
  const isDisabled = isBusy || sending !== undefined
  return (
    <div className={styles.bar}>
      {branch && (
        <>
          <Icon name="branch" />
          <span className={styles.branch} title={branch}>
            {branch}
          </span>
        </>
      )}
      {start && 'into' in start && (
        <>
          <span className={styles.quiet}>into</span>
          <Into codebase={codebase} into={start.into} onChange={onInto} />
        </>
      )}
      {start?.is === 'ready' && (
        <span className={styles.size}>
          {sizeWords(start)} <AddedLines {...sumOf(start.changes.files)} />
        </span>
      )}
      <span className={styles.rest} />
      {start?.is === 'notPushed' && (
        <Button kind="primary" isPending={isBusy} onPress={onPush}>
          Push
        </Button>
      )}
      {start?.is === 'open' && (
        <Button kind="primary" onPress={() => onOpen(start.number)}>
          {`Open #${start.number}`}
        </Button>
      )}
      {start?.is === 'ready' && (
        <>
          <Button isDisabled={isDisabled} isPending={sending === 'draft'} onPress={() => onCreate(true)}>
            Create as draft
          </Button>
          <Button
            kind="primary"
            isDisabled={isDisabled}
            isPending={sending === 'ready'}
            onPress={() => onCreate(false)}
          >
            Create pull request
          </Button>
        </>
      )}
    </div>
  )
}
