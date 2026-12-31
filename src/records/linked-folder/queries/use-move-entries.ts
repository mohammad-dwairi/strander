import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { type CodeFiles, isWithin, settled } from '@records/codebase'
import type { EntryMove, EntryOnMac } from '../places'

export interface EntriesTo {
  readonly project: LinkedFoldersOfProject
  readonly entries: readonly EntryOnMac[]
  /** The folder that they go into, of the same linked folder or of another. */
  readonly into: EntryOnMac
}

/** What went, and why the next one did not. */
export interface Went {
  readonly done: readonly EntryMove[]
  readonly failed?: { readonly entry: EntryOnMac; readonly error: CommandError }
}

/** Does it with one after another, until one does not go. */
const each = async (
  command: 'move_linked_entry' | 'copy_linked_entry',
  { project, entries, into }: EntriesTo
): Promise<Went> => {
  const done: EntryMove[] = []
  for (const entry of entries) {
    try {
      const path = await call(command, {
        from: { ...project, id: entry.folderId },
        path: entry.path,
        to: { ...project, id: into.folderId },
        into: into.path
      })
      done.push({ from: entry, to: { folderId: into.folderId, path } })
    } catch (error) {
      return { done, failed: { entry, error: error as CommandError } }
    }
  }
  return { done }
}

const readAgain = (cache: QueryClient) => void cache.invalidateQueries({ queryKey: ['code-folders'] })

/** Moves files and folders into another folder, once what is typed in them is saved. */
export const useMoveEntries = (files: CodeFiles) => {
  const cache = useQueryClient()
  return useMutation<Went, CommandError, EntriesTo>({
    mutationFn: async (to) => {
      const held: (() => void)[] = []
      try {
        for (const { folderId, path } of to.entries) {
          await settled(files, folderId, [path])
          // What is typed from here on would be saved where the file is not any more.
          held.push(files.hold(folderId, (one) => isWithin(one, path)))
        }
        return await each('move_linked_entry', to)
      } finally {
        held.forEach((release) => release())
      }
    },
    onSettled: () => readAgain(cache)
  })
}

/** Copies files and folders into a folder. One whose name is taken there gets another. */
export const useCopyEntries = (files: CodeFiles) => {
  const cache = useQueryClient()
  return useMutation<Went, CommandError, EntriesTo>({
    mutationFn: async (to) => {
      for (const { folderId, path } of to.entries) {
        await settled(files, folderId, [path])
      }
      return each('copy_linked_entry', to)
    },
    onSettled: () => readAgain(cache)
  })
}
