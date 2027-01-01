import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { NewProject } from '@ipc/types/new-project'
import { aiAccessKey } from '@records/ai-access'
import { write } from './cache'

/** Creates a project. The caller makes the id once and keeps it for another try, so that one intent makes one project. */
export const useCreateProject = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (project: NewProject) => call('create_project', project),
    onSuccess: (created) => {
      void cache.invalidateQueries({ queryKey: aiAccessKey })
      return write(cache, created.workspaceId, (projects) => [
        ...projects.filter(({ id }) => id !== created.id),
        created
      ])
    }
  })
}
