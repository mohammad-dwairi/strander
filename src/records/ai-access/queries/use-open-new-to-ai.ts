import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { AiAccess } from '@ipc/types/ai-access'
import type { NewProjectsForAi } from '@ipc/types/new-projects-for-ai'
import { changeRead } from '@records/saving'
import { aiAccessKey } from './cache'

/** Says whether the projects that are created later are open to AI apps. */
export const useOpenNewToAi = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (say: NewProjectsForAi) => call('open_new_to_ai', say),
    onSuccess: (access) => changeRead<AiAccess>(cache, aiAccessKey, () => access),
    onError: () => cache.invalidateQueries({ queryKey: aiAccessKey })
  })
}
