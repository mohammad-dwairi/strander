import { useMutation, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { AppsOfLinkedFile } from '@ipc/types/apps-of-linked-file'
import type { CommandError } from '@ipc/types/command-error'
import type { LinkedFileFacts } from '@ipc/types/linked-file-facts'
import type { LinkedFileForApp } from '@ipc/types/linked-file-for-app'
import type { LinkedFilePlace } from '@ipc/types/linked-file-place'

/** How large a file is, and when it was changed. With `again` it looks again after so many milliseconds. */
export const useLinkedFile = ({ folder, path }: LinkedFilePlace, again?: number) =>
  useQuery<LinkedFileFacts, CommandError>({
    queryKey: ['linked-file', folder.id, path],
    queryFn: () => call('look_at_linked_file', { folder, path }),
    refetchInterval: again ?? false
  })

/** The apps of the Mac that open a file. */
export const useAppsOfLinkedFile = ({ folder, path }: LinkedFilePlace) =>
  useQuery<AppsOfLinkedFile, CommandError>({
    queryKey: ['apps-of-linked-file', folder.id, path],
    queryFn: () => call('list_apps_of_linked_file', { folder, path })
  })

/** Opens a file in one of these apps. */
export const useOpenLinkedFile = () =>
  useMutation<null, CommandError, LinkedFileForApp>({
    mutationFn: (file) => call('open_linked_file', file)
  })
