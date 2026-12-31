import { useQuery } from '@tanstack/react-query'

import { listRunning } from './cache'

/** How long until it is looked again what runs, in milliseconds. A terminal tells nobody when a program starts in it. */
const AGAIN = 2000

/** The programs that run in the terminals of every window, that of the oldest terminal first. */
export const useRunning = () =>
  useQuery({
    queryKey: ['running-programs'],
    queryFn: listRunning,
    refetchInterval: AGAIN
  })
