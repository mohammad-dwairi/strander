import type { QueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { ChangeRef } from '@ipc/types/change-ref'

/** What a change says never changes. */
export const changeOf = (change: ChangeRef) => ({
  queryKey: ['change', change.workspaceId, change.id],
  queryFn: () => call('read_change', change),
  staleTime: Infinity
})

/** What is read of the records of a workspace, by the first word of its key. */
const records = [
  'ai-access',
  'pinned-notes',
  'board',
  'folders',
  'review',
  'item',
  'items',
  'linked-tickets',
  'projects',
  'questions',
  'recent',
  'reminders',
  'saved-before',
  'ticket',
  'trackers'
]

/** Reads every record on screen again, after something else than a view of its own changed some of them. */
export const readRecordsAgain = (cache: QueryClient) =>
  cache.invalidateQueries({
    predicate: ({ queryKey }) => records.includes(String(queryKey[0]))
  })
