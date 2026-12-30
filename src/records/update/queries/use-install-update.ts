import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { UpdateState } from '@ipc/types/update-state'
import { updateKey } from './cache'

/** Downloads a version and installs it. It goes on when nobody looks at it any more. */
export const useInstallUpdate = () => {
  const cache = useQueryClient()
  const change = async (stage: UpdateState['stage']) => {
    // What was asked before would answer with what was before.
    await cache.cancelQueries({ queryKey: updateKey })
    cache.setQueryData<UpdateState>(updateKey, (state) => state && { ...state, stage })
  }
  return useMutation({
    mutationFn: (version: string) => call('install_update', { version }),
    onMutate: () => change({ is: 'downloading', percent: 0 }),
    onSuccess: ({ stage }) => change(stage),
    onError: () => change({ is: 'waiting' })
  })
}
