import type { FC } from 'react'

import type { PullRequestStart } from '@ipc/types/pull-request-start'

interface StartWordsProps {
  readonly start: Exclude<PullRequestStart, { is: 'ready' }>
}

/** What stands in the way of a pull request of the branch. */
export const StartWords: FC<StartWordsProps> = ({ start }) => {
  switch (start.is) {
    case 'noBranch':
      return 'A commit is checked out here, and no branch. Check out a branch or create one first.'
    case 'elsewhere':
      return (
        <>
          <b>{start.branch}</b> goes to a remote that is not on GitHub.
        </>
      )
    case 'notPushed':
      return (
        <>
          <b>{start.branch}</b> has commits that are not on GitHub yet. Push them first.
        </>
      )
    case 'open':
      return (
        <>
          <b>#{start.number}</b> is open for this branch already. What you push is added to it.
        </>
      )
    case 'intoItself':
      return (
        <>
          <b>{start.branch}</b> is the branch that others are merged into. Create a new branch for your commits, or
          choose another one to merge into.
        </>
      )
    case 'nothingNew':
      return (
        <>
          <b>{start.branch}</b> has no commit that <b>{start.into}</b> does not have.
        </>
      )
  }
}
