import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { ViewedFile } from '@ipc/types/viewed-file'
import { AGAIN, viewedKey } from './cache'

/** The files of a pull request that the person marked as viewed, as GitHub keeps them. */
export const useViewedFiles = (codebase: CodebaseOfProject, number: number) =>
  useQuery({
    queryKey: viewedKey(codebase.id, number),
    queryFn: () => call('list_viewed_files', { codebase, number }),
    refetchInterval: AGAIN
  })

/** Marks a file as viewed on GitHub, or takes the mark away. It is on screen at once, and goes again when GitHub refuses it. */
export const useMarkViewed = (codebase: CodebaseOfProject, number: number) => {
  const cache = useQueryClient()
  const key = viewedKey(codebase.id, number)
  return useMutation({
    mutationKey: key,
    // One after the other, so that the last word on a file is the last one that GitHub gets.
    scope: { id: key.join(' ') },
    mutationFn: (mark: { readonly path: string; readonly isViewed: boolean }) =>
      call('mark_file_viewed', { codebase, number, ...mark }),
    onMutate: async ({ path, isViewed }) => {
      await cache.cancelQueries({ queryKey: key })
      cache.setQueryData<ViewedFile[]>(key, (all = []) => [
        ...all.filter((file) => file.path !== path),
        ...(isViewed ? [{ path, isChanged: false }] : [])
      ])
    },
    // What GitHub has by now would take the marks away that are still on their way.
    onSettled: () =>
      cache.isMutating({ mutationKey: key }) === 1 ? cache.invalidateQueries({ queryKey: key }) : undefined
  })
}
