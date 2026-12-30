import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { knownUpdateKey } from './cache'

/** How long until it is read again, in milliseconds. The core looks by itself, and another window can have asked. */
const AGAIN = 5000

/** What is known of a newer Strander, which costs no look at GitHub. */
export const useKnownUpdate = () =>
  useQuery({ queryKey: knownUpdateKey, queryFn: () => call('read_update', {}), refetchInterval: AGAIN }).data
