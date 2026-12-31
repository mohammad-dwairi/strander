import type { FC } from 'react'

import { Nothing } from '@components/nothing'
import type { GitState } from '@ipc/types/git-state'
import { remoteOf } from '@records/git'

/** That every change is in a commit, and whether the remote has them too. */
export const NoChanges: FC<{ readonly state: GitState }> = ({ state: { head, branch, upstream, ahead } }) =>
  head === null ? (
    <Nothing title="Nothing to commit yet">What you write in this folder is listed here.</Nothing>
  ) : (
    <Nothing isDone title="Nothing to commit">
      {[
        'Every change is in a commit.',
        branch &&
          (upstream && ahead === 0
            ? `${branch} has all of them, and so does ${remoteOf(upstream)}.`
            : `${branch} has all of them.`)
      ]
        .filter(Boolean)
        .join(' ')}
    </Nothing>
  )
