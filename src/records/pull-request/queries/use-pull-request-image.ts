import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { ofCodebase } from './cache'

/** An image that a text of a pull request names, as its bytes. It is asked for once. */
export const usePullRequestImage = (codebase: CodebaseOfProject, address: string) =>
  useQuery({
    queryKey: [...ofCodebase(codebase.id), 'image', address],
    queryFn: async () => new Uint8Array(await call('read_pull_request_image', { codebase, address })),
    staleTime: Infinity,
    retry: false
  })
