import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { dayOf } from '@records/reminder'
import { recentKey } from '@records/saving'
import { momentsOf, pulseDays } from '../weeks'

/** How the work in a workspace goes, over the last 13 weeks. */
export const usePulse = (workspaceId: string, now: Date) => {
  const today = dayOf(now)
  return useQuery({
    // Read again whenever something is saved, and once a day is over.
    queryKey: [...recentKey(workspaceId), 'pulse', today],
    queryFn: () => call('read_pulse', { workspaceId, days: momentsOf(pulseDays(today)), today })
  })
}
