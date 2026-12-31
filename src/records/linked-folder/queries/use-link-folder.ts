import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { Codebase } from '@ipc/types/codebase'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFolderOfProject } from '@ipc/types/linked-folder-of-project'
import { codebasesKey } from '@records/codebase'
import { noteSaved } from '@records/saving'
import { noteLinked } from './cache'

/** Lets the person choose a folder and links it, unless it has Git. It gives nothing when they choose none. */
export const useLinkFolder = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (place: LinkedFolderOfProject) => call('link_folder', place),
    onSuccess: (chosen, place) => {
      if (chosen?.is === 'linked') {
        noteLinked(cache, place, chosen.folder)
      }
    }
  })
}

/** What a folder with Git became. */
export type LinkedAs =
  { readonly as: 'folder'; readonly folder: LinkedFolder } | { readonly as: 'codebase'; readonly codebase: Codebase }

/** Links the folder with Git that the person chose, as what they say. */
export const useLinkChosen = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: async ({
      place,
      as
    }: {
      readonly place: LinkedFolderOfProject
      readonly as: LinkedAs['as']
    }): Promise<LinkedAs> =>
      as === 'folder'
        ? { as, folder: await call('link_chosen_folder', place) }
        : { as, codebase: await call('link_chosen_codebase', place) },
    onSuccess: (linked, { place }) => {
      if (linked.as === 'folder') {
        return noteLinked(cache, place, linked.folder)
      }
      const { workspaceId, projectId } = place
      noteSaved(cache, workspaceId)
      cache.setQueryData<Codebase[]>(codebasesKey(workspaceId, projectId), (all = []) => [...all, linked.codebase])
    }
  })
}
