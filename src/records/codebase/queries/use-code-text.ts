import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { LINKS_AGAIN } from './cache'
import { codeText } from './code-text'

/** The text of a file as the disk has it, to look at alone, and once more every few seconds where it stays in sight. */
export const useCodeText = (
  codebase: CodebaseOfProject,
  path?: string,
  { isWatched = false }: { readonly isWatched?: boolean } = {}
) => {
  const query = codeText(codebase, path ?? '')
  return useQuery({
    ...query,
    queryFn: path === undefined ? skipToken : query.queryFn,
    refetchInterval: isWatched && LINKS_AGAIN,
    // The text of the file before stays until that of this one is there.
    placeholderData: keepPreviousData
  })
}
