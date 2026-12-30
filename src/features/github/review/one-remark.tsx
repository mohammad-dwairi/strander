import type { FC, ReactNode } from 'react'

import { Markdown } from '@components/markdown'
import type { Remark } from '@ipc/types/remark'
import type { Reply } from '@ipc/types/reply'
import { remarkWords } from '@records/pull-request'
import { exactMoment, sentenceMoment } from '@records/words'
import { AboutLines } from './about-lines'
import { Happened } from './happened'
import { Mark } from './mark'
import { Saying } from './saying'
import styles from './talk.module.css'

interface OneRemarkProps {
  readonly remark: Remark
  readonly now: Date
  /** Where it can be answered, by what an answer to it names. */
  readonly answerTo: (comment: number, author: string) => ReactNode
  /** Shows what was changed in a file. Nothing where that is on screen already. */
  readonly onOpenFile?: (path: string) => void
}

/** The signs of what is more than a comment. */
const decided = {
  reviewed: { icon: 'comment' },
  approved: { icon: 'done', tone: 'good' },
  changesRequested: { icon: 'comment', tone: 'waiting' },
  dismissed: { icon: 'minus' }
} as const

/** Something that somebody said, with what others answered. */
export const OneRemark: FC<OneRemarkProps> = ({ remark, now, answerTo, onOpenFile }) => {
  const { kind, isOwn, author, at, text, path, replies } = remark
  const by = (who: Reply) => (who.isOwn ? 'own' : 'other')
  const when = (at: string) => <time title={exactMoment(at)}>{sentenceMoment(at, now)}</time>
  return (
    <div className={styles.talk}>
      {kind !== 'comment' && kind !== 'onFile' && (
        <Happened {...decided[kind]} who={isOwn ? 'You' : author} at={at} now={now}>
          {remarkWords[kind]}
        </Happened>
      )}
      {onOpenFile && path && <AboutLines remark={remark} path={path} onOpenFile={onOpenFile} />}
      {text.trim() && (
        <Saying
          name={author}
          by={by(remark)}
          when={when(at)}
          marks={
            <>
              {remark.isResolved && <Mark of="resolved" />}
              {remark.isOutdated && <Mark of="outdated" />}
            </>
          }
        >
          <Markdown text={text} level={3} from="github" />
        </Saying>
      )}
      {replies.map((reply, index) => (
        <Saying key={`${reply.at} ${index}`} name={reply.author} by={by(reply)} when={when(reply.at)}>
          <Markdown text={reply.text} level={3} from="github" />
        </Saying>
      ))}
      {remark.isCut && <p className={styles.more}>There are more answers on GitHub.</p>}
      {remark.answersTo !== null && answerTo(remark.answersTo, author)}
    </div>
  )
}
