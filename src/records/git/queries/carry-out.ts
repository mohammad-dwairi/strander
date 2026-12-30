import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
import type { PullKind } from '@ipc/types/pull-kind'

/** What a person can ask Git to do. */
export type GitTask =
  | {
      readonly do: 'commit'
      readonly message: string
      readonly paths: string[]
      readonly isPushed: boolean
    }
  | { readonly do: 'rollback'; readonly paths: string[] }
  | { readonly do: 'switch'; readonly name: string }
  /** `at` is the hash of the commit where it starts, or null for what is checked out. */
  | {
      readonly do: 'create'
      readonly name: string
      readonly at: string | null
    }
  /** `pull-push` pushes once the pull is through, and nothing when it is not. */
  | { readonly do: 'pull' | 'pull-push'; readonly kind: PullKind }
  | { readonly do: 'fetch' | 'push' }

/** What stands in the way of a task when something that is typed could not be saved. */
export const unsaved: CommandError = {
  kind: 'user',
  code: 'git.unsaved',
  message: 'A file could not be saved.'
}

/** What came of a pull or a push, for the words about it. */
export interface GitOutcome {
  /** Whether the remote had something that was not here. */
  readonly hasPulled?: boolean
  /** How many commits the remote did not have, or nothing for a branch that was not there at all. */
  readonly pushed?: number | null
}

const pull = async (codebase: CodebaseOfProject, kind: PullKind): Promise<GitOutcome> => {
  const before = await call('read_git_state', codebase)
  await call('pull_commits', { codebase, kind })
  const after = await call('read_git_state', codebase)
  return { hasPulled: before?.head !== after?.head }
}

const push = async (codebase: CodebaseOfProject): Promise<GitOutcome> => {
  const state = await call('read_git_state', codebase)
  await call('push_commits', codebase)
  return { pushed: state?.upstream ? state.ahead : null }
}

export const carryOut = async (codebase: CodebaseOfProject, task: GitTask): Promise<GitOutcome | null> => {
  switch (task.do) {
    case 'commit': {
      const { message, paths } = task
      return call('commit_files', { codebase, message, paths })
    }
    case 'rollback':
      return call('rollback_files', { codebase, paths: task.paths })
    case 'switch':
      return call('switch_branch', { codebase, name: task.name })
    case 'create':
      return call('create_branch', {
        codebase,
        name: task.name,
        at: task.at
      })
    case 'pull':
      return pull(codebase, task.kind)
    case 'pull-push':
      return { ...(await pull(codebase, task.kind)), ...(await push(codebase)) }
    case 'fetch':
      return call('fetch_commits', codebase)
    case 'push':
      return push(codebase)
  }
}
