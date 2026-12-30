import { useQueries } from '@tanstack/react-query'

import type { PullRequestRead } from '@ipc/types/pull-request-read'
import { type PullRequestPlace, pullRequestTabId } from '../places'
import { ofCodebase } from './cache'

/** The titles of some pull requests, by the ids of their tabs, as far as they were read. GitHub is asked nothing for them. */
export const useTitles = (places: readonly PullRequestPlace[]): ReadonlyMap<string, string> =>
  useQueries({
    queries: places.map(({ codebaseId, number }) => ({
      queryKey: [...ofCodebase(codebaseId), 'one', number],
      // Without a function of its own, so that the page of it still has the one that asks again.
      enabled: false
    })),
    combine: (all) =>
      new Map(
        all.flatMap(({ data }, at) => (data ? [[pullRequestTabId(places[at]), (data as PullRequestRead).title]] : []))
      )
  })
