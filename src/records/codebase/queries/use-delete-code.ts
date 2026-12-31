import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodeEntryPlace } from '@ipc/types/code-entry-place'
import type { CommandError } from '@ipc/types/command-error'
import type { CodeFiles } from '../code-files'
import { settled } from './cache'

/** What went to the Trash, and why the next one did not. */
interface Deleted<Entry> {
  readonly gone: readonly Entry[]
  readonly error?: CommandError
}

/** Moves files and folders to the Trash, one after another, until one of them does not go. */
export const useDeleteCode = <Entry extends CodeEntryPlace>(files: CodeFiles) => {
  const cache = useQueryClient()
  return useMutation<Deleted<Entry>, CommandError, readonly Entry[]>({
    mutationFn: async (entries) => {
      for (const { codebase, path } of entries) {
        await settled(files, codebase.id, [path])
      }
      const gone: Entry[] = []
      for (const entry of entries) {
        try {
          await call('delete_code_entry', { codebase: entry.codebase, path: entry.path })
        } catch (error) {
          // What another program deleted meanwhile is as gone as the person wants it.
          if ((error as CommandError).code !== 'code.not-found') {
            return { gone, error: error as CommandError }
          }
        }
        gone.push(entry)
      }
      return { gone }
    },
    onSuccess: () => void cache.invalidateQueries({ queryKey: ['code-folders'] })
  })
}
