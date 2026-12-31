import { useQueryClient } from '@tanstack/react-query'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { ofCodebase, viewedKey } from './cache'

/** Asks GitHub again for a pull request, and for the files of it that the person viewed. */
export const useReadAgain = (codebase: CodebaseOfProject, number: number) => {
  const cache = useQueryClient()
  return () =>
    Promise.all([
      cache.invalidateQueries({ queryKey: [...ofCodebase(codebase.id), 'one', number] }),
      cache.invalidateQueries({ queryKey: viewedKey(codebase.id, number) })
    ])
}
