import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'

export interface FileOfCommit {
  readonly codebase: CodebaseOfProject
  readonly commit: string
  readonly path: string
}

/** How a file of a commit is read. What a commit has never changes. */
export const commitFile = ({ codebase, commit, path }: FileOfCommit) => ({
  queryKey: ['git-commit-file', codebase.id, commit, path],
  queryFn: () => call('read_commit_file', { codebase, commit, path }),
  staleTime: Infinity,
  gcTime: 0
})
