import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { ofCodebase } from './cache'

/** Sends an answer to a comment to GitHub. */
export const useSendAnswer = (codebase: CodebaseOfProject, number: number) => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (answer: { readonly comment: number; readonly text: string }) =>
      call('send_answer', { codebase, number, ...answer }),
    // It ends once the answer is read, so that it is never in sight twice or not at all.
    onSuccess: () => cache.invalidateQueries({ queryKey: [...ofCodebase(codebase.id), 'one', number] })
  })
}
