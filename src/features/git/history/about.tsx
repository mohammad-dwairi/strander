import { type FC, useRef } from 'react'

import { CopyButton } from '@components/controls'
import type { CommitRead } from '@ipc/types/commit-read'
import { shortHash } from '@records/git'
import { exactMoment, sentenceMoment } from '@records/words'
import styles from './history-panel.module.css'

interface AboutProps {
  readonly read: CommitRead
  readonly now: Date
}

export const About: FC<AboutProps> = ({ read: { commit, message }, now }) => {
  const hash = useRef<HTMLElement>(null)
  const end = message.indexOf('\n')
  const subject = end < 0 ? message : message.slice(0, end)
  const rest = end < 0 ? '' : message.slice(end).trim()
  return (
    <div role="group" aria-label="Message" tabIndex={0} className={styles.about}>
      <p className={styles.message}>{subject}</p>
      {rest && <p className={styles.rest}>{rest}</p>}
      <p className={styles.by}>
        <span>
          {commit.author}
          {commit.authoredAt && (
            <>
              , <time title={exactMoment(commit.authoredAt)}>{sentenceMoment(commit.authoredAt, now)}</time>
            </>
          )}
          ,
        </span>
        <code ref={hash}>{shortHash(commit.id)}</code>
        <CopyButton label="Copy hash" text={commit.id} shown={hash} />
      </p>
    </div>
  )
}
