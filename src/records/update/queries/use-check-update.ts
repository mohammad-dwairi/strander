import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { knownUpdateKey } from './cache'

/** Asks GitHub for a newer Strander now, by a press. What it finds is known everywhere in the window at once. */
export const useCheckUpdate = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: () => call('check_update', {}),
    onSuccess: (state) => cache.setQueryData(knownUpdateKey, state)
  })
}
