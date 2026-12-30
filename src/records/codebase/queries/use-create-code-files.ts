import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { call } from '@ipc/commands'
import { noteSaved } from '@records/saving'
import { createCodeFiles } from '../code-files'

/** The files that are open in the window, which its views come and go without. */
export const useCreateCodeFiles = () => {
  const cache = useQueryClient()
  const [files] = useState(() =>
    createCodeFiles({
      read: (file) => call('read_code_file', file),
      save: async (change) => {
        const saved = await call('write_code_file', change)
        noteSaved(cache, change.codebase.workspaceId)
        return saved
      }
    })
  )
  return files
}
