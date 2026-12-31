import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useGitState } from './use-git-state'

/**
 * The commit that has a file as the disk has it, or null while what is in it is not committed. Nothing while it is not
 * known, and in a codebase without one.
 */
export const useCommitOf = (codebase: CodebaseOfProject | undefined, path: string) => {
  const { data: git } = useGitState(codebase)
  if (!codebase || !git?.head) {
    return undefined
  }
  const { head, changes, isCut } = git
  return isCut || changes.some((change) => change.path === path) ? null : head
}
