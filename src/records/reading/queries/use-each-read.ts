import { hashKey, type QueryKey, useQueries, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'

import type { CommandError } from '@ipc/types/command-error'

/**
 * What is known of each that is asked for, in their order, and nothing for one that is not asked for. Equal ones are
 * read once. It stays the same while nothing changed, as long as the two functions do.
 */
export const useEachRead = <Asked extends object, Read, Key extends QueryKey, Known>(
  asked: readonly (Asked | undefined)[],
  queryOf: (asked: Asked) => UseQueryOptions<Read, CommandError, Read, Key> & { readonly queryKey: Key },
  knownOf: (result: UseQueryResult<Read>) => Known
) => {
  const queries = useMemo(
    () => new Map(asked.filter((one) => !!one).map((one) => [hashKey(queryOf(one).queryKey), queryOf(one)])),
    [asked, queryOf]
  )
  const combine = useCallback((results: UseQueryResult<Read>[]) => results.map(knownOf), [knownOf])
  const known = useQueries({ queries: [...queries.values()], combine })
  return useMemo(() => {
    const byKey = new Map([...queries.keys()].map((key, at) => [key, known[at]]))
    return asked.map((one) => one && byKey.get(hashKey(queryOf(one).queryKey)))
  }, [asked, queryOf, queries, known])
}
