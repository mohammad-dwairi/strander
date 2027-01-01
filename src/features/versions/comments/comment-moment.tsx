import type { FC } from 'react'

import type { DocumentComment } from '@ipc/types/document-comment'
import { nearMoment } from '@records/words'
import styles from './comments.module.css'

export interface CommentMomentProps {
  readonly comment: DocumentComment
  readonly now: Date
}

/** When the person wrote a comment and on which version, and when an app read it. */
export const CommentMoment: FC<CommentMomentProps> = ({ comment: { at, version, readBy, readAt }, now }) => (
  <p className={styles.quiet}>
    {`You, ${nearMoment(at, now)}${version ? `, on version ${version}` : ''}`}
    {readBy && readAt && (
      <>
        <br />
        {`${readBy} read it ${nearMoment(readAt, now)}`}
      </>
    )}
  </p>
)
