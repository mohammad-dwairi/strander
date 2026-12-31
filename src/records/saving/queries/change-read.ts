import type { QueryClient, QueryKey } from '@tanstack/react-query'

/** Changes what is read, or leaves it when nothing is. */
export type ChangeOfRead<Read> = (read: Read | undefined) => Read | undefined

/** Says whether what is read was old, or about to be read again. */
const put = async <Read>(cache: QueryClient, queryKey: QueryKey, change: ChangeOfRead<Read>) => {
  const state = cache.getQueryState(queryKey)
  const wasOld = state !== undefined && (state.isInvalidated || state.fetchStatus !== 'idle')
  await cache.cancelQueries({ queryKey, exact: true })
  cache.setQueryData<Read>(queryKey, change)
  return wasOld
}

/**
 * Writes what the core answered into what is read already. A read under way can be older than the answer, so it is
 * stopped. It can also be there for what somebody else changed, so another one takes its place.
 */
export const changeRead = async <Read>(cache: QueryClient, queryKey: QueryKey, change: ChangeOfRead<Read>) => {
  if (await put(cache, queryKey, change)) {
    void cache.invalidateQueries({ queryKey, exact: true })
  }
}

/** The same where the answer does not tell all that it changed: what is written is on screen until all is read again. */
export const changeAndReadAgain = async <Read>(cache: QueryClient, queryKey: QueryKey, change: ChangeOfRead<Read>) => {
  await put(cache, queryKey, change)
  await cache.invalidateQueries({ queryKey, exact: true })
}
