import type { FC } from 'react'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CodeFiles } from '@records/codebase'
import { useGitState } from '@records/git'
import styles from '../github.module.css'
import type { PullRequestDraft } from './draft'
import { NewPullRequest } from './new-pull-request'

export interface NewPullRequestPageProps {
  readonly codebase: CodebaseOfProject
  readonly files: CodeFiles
  /** What the person wrote for each branch, by its name. */
  readonly drafts: Readonly<Record<string, PullRequestDraft>>
  readonly onDraft: (branch: string, draft: PullRequestDraft) => void
  /** Shows a pull request in the place of this page. */
  readonly onOpen: (number: number) => void
  readonly onTerminal: () => void
}

/** A page for the pull request of the branch that is checked out, whichever that is by now. */
export const NewPullRequestPage: FC<NewPullRequestPageProps> = ({ codebase, drafts, onDraft, ...rest }) => {
  const { data: state } = useGitState(codebase)
  const branch = state?.branch ?? ''
  return (
    <article aria-label="New pull request" className={styles.page}>
      {state && (
        <NewPullRequest
          key={branch}
          codebase={codebase}
          state={state}
          draft={drafts[branch] ?? {}}
          onDraft={(draft) => onDraft(branch, draft)}
          {...rest}
        />
      )}
    </article>
  )
}
