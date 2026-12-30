import type { FC } from 'react'

import { Button, Buttons, IconButton } from '@components/controls'
import { GitError } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useAllowPullRequests, useGitHubPlace } from '@records/pull-request'
import { BranchCard, type BranchCardProps } from '../branch'
import styles from '../github.module.css'
import { Listed } from './listed'
import { NotOnGitHub } from './not-on-github'
import { Tools } from './tools'

export interface PullRequestPanelProps {
  readonly codebase: CodebaseOfProject
  /** The name of the codebase. */
  readonly name: string
  /** The repository whose pull requests Strander may read, if any. */
  readonly allowed: string | null
  /** What is checked out there, with the pull request that the person writes of it. */
  readonly checkedOut: Pick<BranchCardProps, 'state' | 'files' | 'isWriting'>
  /** The number of the pull request on screen. */
  readonly openNumber?: number
  readonly onOpen: (number: number) => void
  /** Is told once the person turned it off. */
  readonly onTurnedOff: () => void
  /** Asks what a new one of the checked-out branch says. */
  readonly onCreate: () => void
  readonly onTerminal: () => void
  readonly now: Date
  readonly onHide: () => void
}

/** The open pull requests of a codebase, or what lets Strander read them. */
export const PullRequestPanel: FC<PullRequestPanelProps> = ({
  codebase,
  name,
  allowed,
  checkedOut,
  openNumber,
  onOpen,
  onTurnedOff,
  onCreate,
  onTerminal,
  now,
  onHide
}) => {
  const place = useGitHubPlace(codebase)
  const allow = useAllowPullRequests(codebase)
  const repository = place.data?.repository
  const isOn = repository != null && repository === allowed
  return (
    <section aria-label="Pull requests" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Pull requests</h2>
        {isOn && (
          <Tools codebase={codebase} name={name} onTurnOff={() => allow.mutate(null, { onSuccess: onTurnedOff })} />
        )}
        <IconButton icon="minus" label="Hide pull requests" onPress={onHide} />
      </header>
      {!isOn && (
        <p className={styles.place}>
          <span className={styles.codebase}>{name}</span>
          {repository && <span className={styles.repository}>{repository}</span>}
        </p>
      )}
      {place.error && (
        <div className={styles.problem}>
          <GitError error={place.error} />
        </div>
      )}
      {allow.error && (
        <div className={styles.problem}>
          <GitError error={allow.error} />
        </div>
      )}
      {place.data !== undefined && !repository && <NotOnGitHub name={name} place={place.data} />}
      {repository && !isOn && (
        <div className={styles.guide}>
          <p>See the pull requests of this repository here.</p>
          <p>
            For this, Strander goes online. It asks github.com alone, about {repository} alone: while this panel, a pull
            request or a tracker with a linked one is on screen, and once after you push.
          </p>
          <p>
            It only reads, until you create a pull request or send a review of your own. You can turn this off at any
            time.
          </p>
          <Buttons>
            <Button kind="primary" isPending={allow.isPending} onPress={() => allow.mutate(repository)}>
              {`Turn on for ${name}`}
            </Button>
          </Buttons>
        </div>
      )}
      {isOn && (
        <>
          <BranchCard codebase={codebase} {...checkedOut} onCreate={onCreate} onOpen={onOpen} />
          <Listed codebase={codebase} openNumber={openNumber} onOpen={onOpen} onTerminal={onTerminal} now={now} />
        </>
      )}
    </section>
  )
}
