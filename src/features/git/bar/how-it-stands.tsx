import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { GitState } from '@ipc/types/git-state'
import { remoteOf } from '@records/git'
import styles from './branch-box.module.css'

/** How a branch stands to its remote, in words. */
export const HowItStands: FC<{ readonly state: GitState }> = ({ state: { head, branch, upstream, ahead, behind } }) => {
  if (head && branch && upstream && ahead + behind === 0) {
    return (
      <>
        <span className={styles.same}>
          <Icon name="check" />
        </span>
        <span className={styles.words}>Same as {remoteOf(upstream)}</span>
      </>
    )
  }
  const words = !head
    ? 'No commits yet'
    : !branch
      ? 'No branch is checked out'
      : !upstream
        ? 'Only on this Mac'
        : ahead > 0 && behind > 0
          ? ''
          : ahead > 0
            ? 'to push'
            : 'to pull'
  return <span className={styles.words}>{words}</span>
}
