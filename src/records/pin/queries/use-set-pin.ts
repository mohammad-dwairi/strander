import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { PinChoice } from '@ipc/types/pin-choice'
import { noteSaved } from '@records/saving'

/** Pins something to a home page, or takes it from there. */
export const useSetPin = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (choice: PinChoice) => call('set_pin', choice),
    onSettled: (_, __, { workspaceId }) => noteSaved(cache, workspaceId)
  })
}
