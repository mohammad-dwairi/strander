import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { PageToImport } from '@ipc/types/page-to-import'
import { noteSaved } from '@records/saving'
import { writeItem } from './cache'

/** Creates a page of a file of HTML that the person chooses, or gives nothing when they choose none. */
export const useImportPage = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (page: PageToImport) => call('import_page', page),
    onSuccess: async (created, { workspaceId }) => {
      if (!created) {
        return
      }
      noteSaved(cache, workspaceId)
      await writeItem(cache, workspaceId, created)
    }
  })
}
