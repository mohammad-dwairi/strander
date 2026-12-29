import type { FC } from 'react'

import { Dialog } from '@components/controls'
import { GitProblem } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CodeFiles } from '@records/codebase'
import { useGitTasks } from '@records/git'
import { errorWords } from '@records/words'
import { actionWords } from './action-words'
import { Beginning } from './beginning'
import { Into } from './into'
import { NotLinked } from './not-linked'
import { type PullRequestDraft, PullRequestForm } from './pull-request-form'
import { useNewPullRequest } from './use-new-pull-request'

export interface CreatePullRequestProps {
  readonly codebase: CodebaseOfProject
  /** The branch that is checked out. */
  readonly branch: string | null
  readonly files: CodeFiles
  readonly draft: PullRequestDraft
  readonly onDraft: (draft: PullRequestDraft) => void
  /** Opens a pull request, which ends this. */
  readonly onOpen: (number: number) => void
  readonly onTerminal: () => void
  readonly onClose: () => void
}

/** What a pull request of the checked-out branch says, before it goes to GitHub. */
export const CreatePullRequest: FC<CreatePullRequestProps> = ({
  codebase,
  branch,
  files,
  draft,
  onDraft,
  onOpen,
  onTerminal,
  onClose
}) => {
  const { start, said, change, submit, made, isSending, error, linkError, ...form } = useNewPullRequest(
    codebase,
    branch,
    draft,
    onDraft
  )
  const tasks = useGitTasks(codebase, files)
  const is = start.error ? undefined : start.data

  if (made !== undefined && linkError) {
    return <NotLinked number={made} error={linkError} onOpen={onOpen} onClose={onClose} />
  }

  const action = actionWords(is, draft.isDraft)
  const act = () => {
    if (start.data?.is === 'open') {
      onOpen(start.data.number)
    } else if (start.data?.is === 'notPushed') {
      void tasks.run({ do: 'push' }).then(() => start.refetch())
    }
    // The mutation has the reason of a failure.
    else {
      void submit()
        .then((number) => number !== undefined && onOpen(number))
        .catch(() => {})
    }
  }
  return (
    <Dialog
      title="New pull request"
      isWide
      action={action}
      leave={action ? 'Cancel' : 'Close'}
      isPending={isSending || tasks.current !== undefined || start.isPlaceholderData}
      problem={error ? errorWords(error) : undefined}
      onSubmit={act}
      onClose={() => {
        if (!isSending) {
          onClose()
        }
      }}
    >
      <Beginning
        start={start}
        onTerminal={() => {
          onClose()
          onTerminal()
        }}
      />
      {is && 'into' in is && <Into codebase={codebase} into={is.into} onChange={(into) => change({ into })} />}
      {start.data?.is === 'notPushed' && <GitProblem tasks={tasks} />}
      {said && !start.error && <PullRequestForm {...form} isDraft={draft.isDraft ?? false} onChange={change} />}
    </Dialog>
  )
}
