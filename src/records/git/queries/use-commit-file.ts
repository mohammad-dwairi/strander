import { skipToken, useQuery } from '@tanstack/react-query'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { commitFile } from './commit-file'

/** The text of a file before a commit and after it. */
export const useCommitFile = (codebase: CodebaseOfProject, commit: string | undefined, path: string) => {
  const query = commitFile({ codebase, commit: commit ?? '', path })
  return useQuery({ ...query, queryFn: commit ? query.queryFn : skipToken })
}
