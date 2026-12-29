import { type FC, type ReactNode, useState } from 'react'

import { Banner } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { type PullRequestView, useOpenOnGitHub, usePullRequest, useReview } from '@records/pull-request'
import { errorWords } from '@records/words'
import styles from '../github.module.css'
import { GitHubProblem } from '../problem'
import { SendReview } from '../review'
import { Commits } from './commits'
import { PullRequestBar } from './pull-request-bar'
import { PullRequestFiles } from './pull-request-files'
import { PullRequestOverview, type ReviewProps } from './pull-request-overview'

export interface PullRequestPageProps {
  readonly codebase: CodebaseOfProject
  readonly number: number
  readonly view: PullRequestView
  readonly onView: (view: PullRequestView) => void
  readonly onTerminal: () => void
  /** The items of trackers that it is linked to. */
  readonly linked?: ReactNode
  readonly now: Date
}

/** A pull request: what it says and what is said of it, its commits, and the files that it changes. */
export const PullRequestPage: FC<PullRequestPageProps> = ({
  codebase,
  number,
  view,
  onView,
  onTerminal,
  linked,
  now
}) => {
  const { data, error, refetch, isFetching } = usePullRequest(codebase, number)
  const page = useOpenOnGitHub(codebase)
  const { data: review, error: reviewError } = useReview(codebase, number)
  const [isSending, setSending] = useState(false)
  const writing = view.writing ?? []
  const others = (id: string) => writing.filter((one) => one.id !== id)
  const own: ReviewProps = {
    review,
    writing,
    onWrite: (comment) =>
      onView({
        ...view,
        writing: writing.some(({ id }) => id === comment.id)
          ? writing.map((one) => (one.id === comment.id ? comment : one))
          : [...writing, comment]
      }),
    onStop: (id) => onView({ ...view, writing: others(id) })
  }
  const again = () => void refetch()
  return (
    <article aria-label={`Pull request #${number}`} className={styles.page}>
      <PullRequestBar
        pull={data}
        review={review}
        part={view.part}
        onPart={(part) => onView({ ...view, part })}
        isWaiting={!data && !error}
        isFetching={isFetching}
        onSend={() => setSending(true)}
        onAgain={again}
        onGitHub={() => page.mutate(number)}
      />
      {[page.error, reviewError].map(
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
            <Banner onRetry={again}>{`${errorWords(error)} You see what was read last.`}</Banner>
          </div>
        ) : (
          <div className={styles.column}>
            <GitHubProblem error={error} onAgain={again} onTerminal={onTerminal} />
          </div>
        ))}
      {data && view.part === 'overview' && (
        <PullRequestOverview
          {...own}
          codebase={codebase}
          pull={data}
          now={now}
          linked={linked}
          onOpenFile={(path) => onView({ ...view, part: 'files', path })}
        />
      )}
      {data && view.part === 'commits' && <Commits pull={data} now={now} />}
      {data && view.part === 'files' && (
        <PullRequestFiles
          codebase={codebase}
          pull={data}
          {...own}
          now={now}
          path={view.path}
          onPath={(path) => onView({ ...view, part: 'files', path })}
        />
      )}
      {isSending && data && review && (
        <SendReview codebase={codebase} pull={data} review={review} onClose={() => setSending(false)} />
      )}
    </article>
  )
}
