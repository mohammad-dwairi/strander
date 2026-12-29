import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { dayAfter, startOf } from '@records/reminder'
import { recentKey } from '@records/saving'

/** What was done in a workspace on one day, the last first, or nothing without a day. */
export const useActivityOfDay = (workspaceId: string, day?: string) =>
  useQuery({
    queryKey: [...recentKey(workspaceId), 'activity-of-day', day],
    queryFn: day
      ? () => {
          const [from, until] = [day, dayAfter(day, 1)].map((one) => startOf(one).toISOString())
          return call('list_activity_during', { workspaceId, during: { from, until } })
        }
      : skipToken
  })
