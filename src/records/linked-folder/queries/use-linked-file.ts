import { useMutation, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import type { LinkedFileFacts } from '@ipc/types/linked-file-facts'
import type { LinkedFileForApp } from '@ipc/types/linked-file-for-app'
import type { LinkedFilePlace } from '@ipc/types/linked-file-place'
import { AGAIN } from '@records/codebase'

/** How large a file is, when it was changed, and the apps of the Mac that open it. `isFollowed` looks again and again. */
export const useLinkedFile = ({ folder, path }: LinkedFilePlace, isFollowed = false) =>
  useQuery<LinkedFileFacts, CommandError>({
    queryKey: ['linked-file', folder.id, path],
    queryFn: () => call('look_at_linked_file', { folder, path }),
    refetchInterval: isFollowed && AGAIN
  })

/** Opens a file in one of these apps. */
export const useOpenLinkedFile = () =>
  useMutation<null, CommandError, LinkedFileForApp>({
    mutationFn: (file) => call('open_linked_file', file)
  })
