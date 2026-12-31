import type { FC } from 'react'

import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import styles from './code-card.module.css'

export interface LineCountsProps {
  readonly file: Pick<FileOfPullRequest, 'additions' | 'deletions'>
}

/** How many lines a pull request adds to a file and takes out of it. */
export const LineCounts: FC<LineCountsProps> = ({ file: { additions, deletions } }) => (
  <span className={styles.counts}>
    {additions > 0 && <span data-change="added">{`+${additions}`}</span>}
    {deletions > 0 && <span data-change="removed">{`−${deletions}`}</span>}
  </span>
)
