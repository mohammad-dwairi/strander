import type { FC } from 'react'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import type { PullRequestView } from '@records/pull-request'
import { Commits, CommitView } from '../commits'

interface PullRequestCommitsProps {
  readonly codebase: CodebaseOfProject
  readonly pull: PullRequestRead
  /** The one that is open, with the way of its chosen file, or nothing for the list. */
  readonly open: PullRequestView['commit']
  readonly onOpen: (open: PullRequestView['commit']) => void
  readonly now: Date
}

/** The commits of a pull request, or the one of them that is open. */
export const PullRequestCommits: FC<PullRequestCommitsProps> = ({ codebase, pull: { commits }, open, onOpen, now }) => {
  // One that was pushed over is no longer among them.
  const commit = commits.find(({ id }) => id === open?.id)
  const show = (id?: string) => onOpen(id ? { id } : undefined)
  return commit ? (
    <CommitView
      key={commit.id}
      codebase={codebase}
      commits={commits}
      commit={commit}
      path={open?.path}
      onPath={(path) => onOpen({ id: commit.id, path })}
      onOpen={show}
      now={now}
    />
  ) : (
    <Commits commits={commits} now={now} onOpen={show} />
  )
}
