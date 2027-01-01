import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { ProjectDeletion } from '@ipc/types/project-deletion'
import { aiAccessKey } from '@records/ai-access'
import { noteSaved } from '@records/saving'
import { keyOf, write } from './cache'

/** Deletes a project for good. */
export const useDeleteProject = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (deletion: ProjectDeletion) => call('delete_project', deletion),
    onSuccess: (_, { workspaceId, id }) => {
      noteSaved(cache, workspaceId)
      void cache.invalidateQueries({ queryKey: aiAccessKey })
      return write(cache, workspaceId, (projects) => projects.filter((project) => project.id !== id))
    },
    onError: (_, { workspaceId }) => cache.invalidateQueries({ queryKey: keyOf(workspaceId) })
  })
}
