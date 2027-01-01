import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { AiAccess } from '@ipc/types/ai-access'
import type { PlacesForAi } from '@ipc/types/places-for-ai'
import { changeRead } from '@records/saving'
import { aiAccessKey } from './cache'

/** Opens places to AI apps, or closes them. */
export const useOpenToAi = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (say: PlacesForAi) => call('open_to_ai', say),
    onSuccess: (access) => changeRead<AiAccess>(cache, aiAccessKey, () => access),
    onError: () => cache.invalidateQueries({ queryKey: aiAccessKey })
  })
}
