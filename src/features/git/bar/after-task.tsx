import type { FC } from 'react'

import { Banner } from '@components/controls'
import type { GitState } from '@ipc/types/git-state'
import { type GitTasks, remoteOf } from '@records/git'
import { count } from '@records/words'
import type { PullRequestOffer } from './git-bar'

interface AfterTaskProps {
  readonly state: GitState
  readonly tasks: GitTasks
  readonly pulls?: PullRequestOffer
}

/** What came of the last pull or push. */
export const AfterTask: FC<AfterTaskProps> = ({ state: { branch, upstream }, tasks: { done, dismiss }, pulls }) => {
  if (!done) {
    return null
  }
  const { hasPulled, pushed, at } = done
  const remote = remoteOf(upstream)
  if (pushed === undefined) {
    return hasPulled ? (
      <Banner kind="done" title={`Pulled from ${remote}`} onDismiss={dismiss} />
    ) : (
      <Banner kind="info" title="Nothing to pull" onDismiss={dismiss}>
        {`You have all commits of ${remote}.`}
      </Banner>
    )
  }
  if (pushed === 0 && !hasPulled) {
    return (
      <Banner kind="info" title="Nothing to push" onDismiss={dismiss}>
        {`${remote} has all of your commits.`}
      </Banner>
    )
  }
  const what = pushed === null ? branch : count(pushed, 'commit')
  const title = hasPulled ? `Pulled, then pushed ${what}` : `Pushed ${what}`
  return pulls ? pulls.afterPush(title, at, dismiss) : <Banner kind="done" title={title} onDismiss={dismiss} />
}
