import type { FC } from 'react'

import { Dialog } from '@components/controls'
import { GitProblem } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CodeFiles } from '@records/codebase'
import { useGitTasks } from '@records/git'
import { errorWords } from '@records/words'
import styles from '../github.module.css'
import { GitHubProblem } from '../problem'
import { Into } from './into'
import { NotLinked } from './not-linked'
import { type PullRequestDraft, PullRequestForm } from './pull-request-form'
import { StartWords } from './start-words'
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
  const { start, said, title, text, tickets, ticket, create, link, change, submit } = useNewPullRequest(
    codebase,
    branch,
    draft,
    onDraft
  )
  const tasks = useGitTasks(codebase, files)
  const is = start.data
  const { number: made } = create.data ?? {}

  if (made !== undefined && link.error) {
    return <NotLinked number={made} error={link.error} onOpen={onOpen} onClose={onClose} />
  }

  const open = is?.is === 'open' ? is.number : undefined
  const action =
    is?.is === 'notPushed'
      ? 'Push'
      : open !== undefined
        ? `Open #${open}`
        : said && (draft.isDraft ? 'Create draft' : 'Create pull request')
  const act = () => {
    if (open !== undefined) {
      onOpen(open)
    } else if (is?.is === 'notPushed') {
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
      action={start.error ? undefined : action}
      leave={action && !start.error ? 'Cancel' : 'Close'}
      isPending={create.isPending || link.isPending || tasks.current !== undefined || start.isPlaceholderData}
      // Once it is there, nothing is left of the doubt.
      problem={create.error && open === undefined ? errorWords(create.error) : undefined}
      onSubmit={act}
      onClose={() => {
        if (!create.isPending && !link.isPending) {
          onClose()
        }
      }}
    >
      {start.error ? (
        <GitHubProblem
          error={start.error}
          onAgain={() => void start.refetch()}
          onTerminal={() => {
            onClose()
            onTerminal()
          }}
        />
      ) : (
        <p role="status" className={is && styles.start}>
          {is ? <StartWords start={is} /> : 'Asking GitHub…'}
        </p>
      )}
      {!start.error && (is?.is === 'ready' || is?.is === 'intoItself' || is?.is === 'nothingNew') && (
        <Into codebase={codebase} into={is.into} onChange={(into) => change({ into })} />
      )}
      {is?.is === 'notPushed' && <GitProblem tasks={tasks} />}
      {said && !start.error && (
        <PullRequestForm
          title={title}
          text={text}
          isDraft={draft.isDraft ?? false}
          tickets={tickets}
          ticket={ticket}
          onChange={change}
        />
      )}
    </Dialog>
  )
}
