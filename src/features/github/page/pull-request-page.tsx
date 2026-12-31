import { type FC, type ReactNode, useState } from 'react'

import { Banner } from '@components/controls'
import { OpenWebContext } from '@components/links'
import { DrawImage } from '@components/markdown'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import {
  type OpenComment,
  type PullRequestView,
  useOpenOnGitHub,
  usePullRequest,
  useReadAgain,
  useReview
} from '@records/pull-request'
import { useOpenWebPage } from '@records/web-link'
import { errorWords } from '@records/words'
import styles from '../github.module.css'
import { GitHubImage } from '../images'
import { GitHubProblem } from '../problem'
import { AnswerField, SendReview } from '../review'
import { PullRequestBar } from './pull-request-bar'
import { PullRequestCommits } from './pull-request-commits'
import { PullRequestFiles } from './pull-request-files'
import { PullRequestOverview, type ReviewProps } from './pull-request-overview'

export interface PullRequestPageProps {
  readonly codebase: CodebaseOfProject
  readonly number: number
  readonly view: PullRequestView
  /** Is told what changes in the view, whatever that is by then. */
  readonly onView: (change: (view: PullRequestView) => PullRequestView) => void
  readonly onTerminal: () => void
  /** The items of trackers that it is linked to. */
  readonly linked?: ReactNode
  /** What leads through it, for its bar. */
  readonly tours?: ReactNode
  readonly now: Date
}

const withComment = (view: PullRequestView, comment: OpenComment): PullRequestView => {
  const { writing = [] } = view
  const isThere = writing.some(({ id }) => id === comment.id)
  return {
    ...view,
    writing: isThere ? writing.map((one) => (one.id === comment.id ? comment : one)) : [...writing, comment]
  }
}

const withAnswer = (view: PullRequestView, comment: number, text: string): PullRequestView => ({
  ...view,
  answers: { ...view.answers, [comment]: text }
})

/** A pull request: what it says and what is said of it, its commits, and the files that it changes. */
export const PullRequestPage: FC<PullRequestPageProps> = ({
  codebase,
  number,
  view,
  onView,
  onTerminal,
  linked,
  tours,
  now
}) => {
  const { data, error, isFetching } = usePullRequest(codebase, number)
  const page = useOpenOnGitHub(codebase)
  const web = useOpenWebPage()
  const { data: review, error: reviewError } = useReview(codebase, number)
  const [isSending, setSending] = useState(false)
  const own: ReviewProps = {
    review,
    writing: view.writing ?? [],
    onWrite: (comment) => onView((view) => withComment(view, comment)),
    onStop: (id) => onView((view) => ({ ...view, writing: view.writing?.filter((one) => one.id !== id) })),
    answerTo: (comment, author) => (
      <AnswerField
        codebase={codebase}
        number={number}
        comment={comment}
        author={author}
        text={view.answers?.[comment] ?? ''}
        onChange={(text) => onView((view) => withAnswer(view, comment, text))}
        // What they wrote on meanwhile stays.
        onSent={(sent) => onView((view) => (view.answers?.[comment] === sent ? withAnswer(view, comment, '') : view))}
      />
    )
  }
  const again = useReadAgain(codebase, number)
  const onGitHub = () => page.mutate(number)
  const openFile = (path: string) => onView((view) => ({ ...view, part: 'files', path }))
  return (
    <article aria-label={`Pull request #${number}`} className={styles.page}>
      <PullRequestBar
        pull={data}
        review={review}
        part={view.part}
        onPart={(part) => onView((view) => ({ ...view, part }))}
        isWaiting={!data && !error}
        isFetching={isFetching}
        tours={tours}
        onSend={() => setSending(true)}
        onAgain={again}
        onGitHub={onGitHub}
      />
      {[page.error, web.error, reviewError].map(
        (error, index) =>
          error && (
            <div key={index} className={styles.problem}>
              <Banner>{errorWords(error)}</Banner>
            </div>
          )
      )}
      {error &&
        (data ? (
          <div className={styles.problem}>
            <Banner onRetry={() => void again()}>{`${errorWords(error)} You see what was read last.`}</Banner>
          </div>
        ) : (
          <div className={styles.column}>
            <GitHubProblem error={error} onAgain={() => void again()} onTerminal={onTerminal} />
          </div>
        ))}
      <OpenWebContext value={web.mutate}>
        <DrawImage
          value={(address, says, width) => (
            <GitHubImage codebase={codebase} address={address} says={says} width={width} onGitHub={onGitHub} />
          )}
        >
          {data && view.part === 'overview' && (
            <PullRequestOverview
              {...own}
              codebase={codebase}
              pull={data}
              now={now}
              linked={linked}
              onOpenFile={openFile}
            />
          )}
          {data && view.part === 'commits' && (
            <PullRequestCommits
              codebase={codebase}
              pull={data}
              open={view.commit}
              onOpen={(commit) => onView((view) => ({ ...view, commit }))}
              now={now}
            />
          )}
          {data && view.part === 'files' && (
            <PullRequestFiles codebase={codebase} pull={data} {...own} now={now} path={view.path} onPath={openFile} />
          )}
        </DrawImage>
      </OpenWebContext>
      {isSending && data && review && (
        <SendReview codebase={codebase} pull={data} review={review} onClose={() => setSending(false)} />
      )}
    </article>
  )
}
