import { useQuery } from '@tanstack/react-query'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import { fileStates } from './file-states'

/** The text of a file before a pull request and after it. Nothing is read without a file. */
export const usePullRequestFile = (
  codebase: CodebaseOfProject,
  { base, head }: { readonly base: string; readonly head: string },
  file?: FileOfPullRequest
) =>
  useQuery({
    ...fileStates({ codebase, base, head, path: file?.path ?? '', pathBefore: file?.pathBefore ?? null }),
    enabled: file !== undefined
  })
