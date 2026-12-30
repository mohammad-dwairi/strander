import type { FC } from 'react'

import type { GitState } from '@ipc/types/git-state'
import { nameOf } from '@records/codebase'
import type { GitTask, GitTasks } from '@records/git'
import { errorWords } from '@records/words'
import { GitError } from './git-error'

interface GitProblemProps {
  readonly state?: GitState | null
  readonly tasks: GitTasks
}

/** What did not happen, in a few words. */
const titles: Record<GitTask['do'], string> = {
  commit: 'Nothing was committed',
  rollback: 'Nothing was rolled back',
  switch: 'The branch was not checked out',
  create: 'The branch was not created',
  fetch: 'The fetch failed',
  pull: 'The pull failed',
  push: 'The push failed',
  'pull-push': 'The pull and push failed'
}

/** The files that both sides changed. */
const conflictWords = (files: readonly string[]) => {
  const names = files.slice(0, 2).map(nameOf)
  const more = files.length - names.length
  const all = more > 0 ? `${names.join(', ')} and ${more} more` : names.join(' and ')
  return `${all} ${files.length === 1 ? 'was' : 'were'} changed on both sides. Your files are as they were.`
}

/** Why the last thing that Git was asked to do failed, and what the person can do about it. */
export const GitProblem: FC<GitProblemProps> = ({ state, tasks }) => {
  const { failed, dismiss, run } = tasks
  if (!failed) {
    return null
  }
  const { task, error } = failed
  const remote = state?.upstream?.split('/')[0] ?? 'The remote'
  switch (error.code) {
    case 'git.behind':
      return (
        <GitError
          kind="waiting"
          title={`${remote} has ${state?.behind ? `${state.behind} newer ${state.behind === 1 ? 'commit' : 'commits'}` : 'newer commits'}`}
          error={error}
          words="Pull them before you push yours."
          actions={[
            {
              name: 'Pull and push',
              kind: 'primary',
              onPress: () => void run({ do: 'pull-push', kind: 'usual' })
            },
            { name: 'Not now', kind: 'quiet', onPress: dismiss }
          ]}
        />
      )
    case 'git.diverged': {
      // What comes after the pull stays asked for.
      const pull = (kind: 'merge' | 'rebase') => () =>
        void run({ do: task.do === 'pull-push' ? 'pull-push' : 'pull', kind })
      return (
        <GitError
          kind="waiting"
          title="Both sides have new commits"
          error={error}
          actions={[
            { name: 'Merge', onPress: pull('merge') },
            { name: 'Rebase', onPress: pull('rebase') },
            { name: 'Not now', kind: 'quiet', onPress: dismiss }
          ]}
        />
      )
    }
    case 'git.conflict': {
      const { files = [] } = (error.details ?? {}) as { files?: readonly string[] }
      return (
        <GitError
          title="The pull stopped: a merge conflict"
          error={error}
          words={files.length > 0 ? conflictWords(files) : errorWords(error)}
          onDismiss={dismiss}
        />
      )
    }
    default:
      return <GitError title={titles[task.do]} error={error} onDismiss={dismiss} />
  }
}
