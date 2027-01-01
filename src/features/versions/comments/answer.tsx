import type { FC } from 'react'

import { Face } from '@components/face'
import { Markdown } from '@components/markdown'
import type { CommentAnswer } from '@ipc/types/comment-answer'
import { nearMoment } from '@records/words'
import type { About } from './about'
import { ChangedFor } from './changed-for'
import styles from './comments.module.css'

export interface AnswerProps {
  readonly about: About
  readonly commentId: string
  readonly answer: CommentAnswer
  readonly now: Date
}

/** What somebody answered to a comment, with what an app changed for it. */
export const Answer: FC<AnswerProps> = ({ about, commentId, answer: { app, text, change, at }, now }) => (
  <li className={styles.answer}>
    <header className={styles.who}>
      <Face name={app ?? undefined} tone={app ? 'app' : 'own'} />
      <span>
        <span className={styles.name}>{app ?? 'You'}</span>
        <span className={styles.quiet}>
          {change && ` changed it in version ${change.version}`}
          {`, ${nearMoment(at, now)}`}
        </span>
      </span>
    </header>
    {text && (
      <div className={`selectable ${styles.small}`}>
        <Markdown text={text} level={3} />
      </div>
    )}
    {change && <ChangedFor {...{ about, commentId }} version={change.version} />}
  </li>
)
