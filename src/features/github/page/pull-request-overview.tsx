import type { FC, ReactNode } from 'react'

import { Markdown } from '@components/markdown'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import type { Review } from '@ipc/types/review'
import { addedWords, mergeWords, type OpenComment, ownNameIn, SaidOf, stateWords, talkOf } from '@records/pull-request'
import { sentenceMoment } from '@records/words'
import styles from '../github.module.css'
import { Labels } from '../labels'
import { CommentForm, Happened, OneRemark, OwnComment } from '../review'
import { Checks } from './checks'

export interface PullRequestOverviewProps extends ReviewProps {
  readonly codebase: CodebaseOfProject
  readonly pull: PullRequestRead
  readonly now: Date
  /** The items of trackers that it is linked to. */
  readonly linked?: ReactNode
  /** Shows what was changed in a file. */
  readonly onOpenFile: (path: string) => void
}

export interface ReviewProps {
  /** What the person did not send yet. */
  readonly review?: Review
  /** The comments that they write right now. */
  readonly writing: readonly OpenComment[]
  readonly onWrite: (comment: OpenComment) => void
  readonly onStop: (id: string) => void
  /** Where a comment is answered. */
  readonly answerTo: (comment: number, author: string) => ReactNode
}

/** What a pull request is for, what stands in its way, and what was said about it. */
export const PullRequestOverview: FC<PullRequestOverviewProps> = ({
  codebase,
  pull,
  review,
  writing,
  onWrite,
  onStop,
  answerTo,
  now,
  linked,
  onOpenFile
}) => {
  const talk = talkOf(pull)
  const merges = mergeWords(pull)
  return (
    <div className={styles.scroll}>
      <div className={styles.column}>
        <header>
          <h1 className={styles.heading}>{pull.title}</h1>
          <p className={styles.under}>
            #{pull.number} by {pull.author}, opened {sentenceMoment(pull.createdAt, now)}. <code>{pull.from}</code> into{' '}
            <code>{pull.into}</code>, <span data-change="added">+{pull.additions}</span>{' '}
            <span data-change="removed">−{pull.deletions}</span>
          </p>
          <Labels labels={pull.labels} />
        </header>
        <ul aria-label="State" className={styles.states}>
          {stateWords(pull).map((said) => (
            <li key={said.words}>
              <SaidOf said={said} />
            </li>
          ))}
          <Checks checks={pull.checks} />
          {merges && (
            <li>
              <SaidOf said={merges} />
            </li>
          )}
        </ul>
        <section aria-labelledby="pull-request-text">
          <h2 id="pull-request-text" className={styles.section}>
            Description
          </h2>
          {pull.text.trim() ? (
            <div className={styles.text}>
              <Markdown text={pull.text} level={3} from="github" />
            </div>
          ) : (
            <p className={styles.quiet}>It has no description.</p>
          )}
          {linked}
        </section>
        {review && review.comments.length > 0 && (
          <section aria-labelledby="pull-request-review">
            <h2 id="pull-request-review" className={styles.section}>
              Your review
            </h2>
            <p className={styles.quiet}>Only you see this until you send it.</p>
            <ol className={styles.talk}>
              {review.comments.map((comment) => {
                const { id } = comment
                const open = writing.find((one) => one.id === id)
                return (
                  <li key={id}>
                    {open ? (
                      <CommentForm
                        codebase={codebase}
                        number={pull.number}
                        open={open}
                        onChange={onWrite}
                        onClose={() => onStop(id)}
                      />
                    ) : (
                      <OwnComment
                        codebase={codebase}
                        number={pull.number}
                        comment={comment}
                        you={ownNameIn(pull)}
                        isOlder={comment.commit !== pull.head}
                        onEdit={onWrite}
                        onOpenFile={onOpenFile}
                      />
                    )}
                  </li>
                )
              })}
            </ol>
          </section>
        )}
        <section aria-labelledby="pull-request-talk">
          <h2 id="pull-request-talk" className={styles.section}>
            Conversation
          </h2>
          {talk.length === 0 && <p className={styles.quiet}>Nobody has said anything yet.</p>}
          <ol className={styles.talk}>
            {talk.map((moment, at) => (
              <li key={`${moment.at} ${at}`}>
                {moment.is === 'commits' ? (
                  <Happened icon="commit" who={moment.author} at={moment.at} now={now}>
                    {addedWords(moment.count)}
                  </Happened>
                ) : (
                  <OneRemark remark={moment.remark} now={now} answerTo={answerTo} onOpenFile={onOpenFile} />
                )}
              </li>
            ))}
          </ol>
        </section>
        {pull.isCut && (
          <p className={styles.quiet}>
            GitHub has more checks, commits, or comments of this pull request than there are here. Open it on GitHub to
            see all of them.
          </p>
        )}
      </div>
    </div>
  )
}
