import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { LinkedFolderOfProject } from '@ipc/types/linked-folder-of-project'
import { noteLinked } from './cache'

/** Takes a linked folder out of its project. The folder itself stays as it is. */
export const useUnlinkFolder = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (place: LinkedFolderOfProject) => call('unlink_folder', place),
    onSuccess: (_, place) => noteLinked(cache, place)
  })
}
