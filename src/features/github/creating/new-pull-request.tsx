import { type FC, useState } from 'react'

import { Banner } from '@components/controls'
import { GitProblem } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { GitState } from '@ipc/types/git-state'
import type { CodeFiles } from '@records/codebase'
import { useGitTasks } from '@records/git'
import { errorWords } from '@records/words'
import styles from '../github.module.css'
import { Beginning } from './beginning'
import type { PullRequestDraft } from './draft'
import { NewBar } from './new-bar'
import { NewCommits } from './new-commits'
import { NewFiles } from './new-files'
import own from './new-pull-request.module.css'
import { PullRequestForm } from './pull-request-form'
import { useNewPullRequest } from './use-new-pull-request'

interface NewPullRequestProps {
  readonly codebase: CodebaseOfProject
  /** What is checked out there. */
  readonly state: GitState
  readonly files: CodeFiles
  readonly draft: PullRequestDraft
  readonly onDraft: (draft: PullRequestDraft) => void
  readonly onOpen: (number: number) => void
  readonly onTerminal: () => void
}

/** What a pull request says and has, before it goes to GitHub, or what stands in its way. */
export const NewPullRequest: FC<NewPullRequestProps> = ({
  codebase,
  state,
  files,
  draft,
  onDraft,
  onOpen,
  onTerminal
}) => {
  const { start, said, change, submit, made, sending, error, linkError, ...form } = useNewPullRequest(
    codebase,
    state.branch,
    draft,
    onDraft
  )
  const tasks = useGitTasks(codebase, files)
  /** Whether they asked for one without a title. */
  const [isUntitled, setUntitled] = useState(false)
  const push = () => void tasks.run({ do: 'push' }).then(() => start.refetch())
  const create = (isDraft: boolean) => {
    setUntitled(!form.title.trim())
    if (!form.title.trim()) {
      return
    }
    // The mutation has the reason of a failure.
    void submit(isDraft)
      .then((number) => number !== undefined && onOpen(number))
      .catch(() => {})
  }
  // It is on GitHub, and only the item of a tracker does not lead to it.
  const isMade = made !== undefined && linkError !== null
  const now = start.error ? undefined : start.data
  return (
    <>
      <NewBar
        codebase={codebase}
        branch={state.branch}
        start={isMade ? { is: 'open', number: made } : now}
        sending={sending}
        isBusy={tasks.current !== undefined || start.isPlaceholderData}
        onInto={(into) => change({ into })}
        onPush={push}
        onOpen={onOpen}
        onCreate={create}
      />
      <div className={styles.scroll}>
        <div className={own.column}>
          {isMade ? (
            <Banner title={`#${made} is on GitHub`}>
              {`It could not be linked to the item. ${errorWords(linkError)} You can link it on its page.`}
            </Banner>
          ) : (
            <Beginning
              start={start}
              problem={error}
              pushing={<GitProblem state={state} tasks={tasks} />}
              onTerminal={onTerminal}
            />
          )}
          {!isMade && said && !start.error && (
            <>
              <PullRequestForm
                {...form}
                isOwnTitle={draft.title !== undefined}
                commitCount={said.commitCount}
                isUntitled={isUntitled && !form.title.trim()}
                onChange={change}
              />
              <NewCommits commits={said.commits} count={said.commitCount} />
              <NewFiles codebase={codebase} branch={said.branch} into={said.into} head={said.head} {...said.changes} />
            </>
          )}
        </div>
      </div>
    </>
  )
}
