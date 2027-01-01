import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { aiAccessKey } from './cache'

/** What AI apps can use, whichever app it is, and what not. */
export const useAiAccess = () => useQuery({ queryKey: aiAccessKey, queryFn: () => call('read_ai_access', {}) })
