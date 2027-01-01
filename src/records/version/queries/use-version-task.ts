import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import type { Item } from '@ipc/types/item'
import type { OneDocument } from '@ipc/types/one-document'
import { readItemsAgain, useItem, writeItem, type Writings } from '@records/item'
import { noteSaved } from '@records/saving'

/** Something that the person does with the versions of a document. */
export type VersionTask =
  | { readonly do: 'save'; readonly name: string }
  | { readonly do: 'go back'; readonly number: number }
  /** They looked at all until this one. */
  | { readonly do: 'see'; readonly number: number }

/** Does something with the versions of a document, once all that is typed in it is saved. */
export const useVersionTask = (document: OneDocument, writings: Writings) => {
  const cache = useQueryClient()
  const { data: item } = useItem(document)

  /** The revision that has all of what is typed. */
  const settled = async () => {
    await writings.settle([document.id])
    const writing = writings.all().get(document.id)
    if (writing?.error) {
      throw writing.error
    }
    return writing?.revision ?? item?.revision ?? 0
  }

  const send = async (task: VersionTask): Promise<Item | undefined> => {
    switch (task.do) {
      case 'save':
        await call('save_version', { document, revision: await settled(), name: task.name.trim() || null })
        return undefined
      case 'go back':
        return call('go_back_to_version', { document, revision: await settled(), number: task.number })
      case 'see':
        await call('note_versions_seen', { document, number: task.number })
        return undefined
    }
  }

  return useMutation<Item | undefined, CommandError, VersionTask>({
    mutationFn: send,
    onSuccess: async (item) => {
      if (item) {
        await writeItem(cache, document.workspaceId, item)
      }
    },
    onSettled: () => {
      noteSaved(cache, document.workspaceId)
      return readItemsAgain(cache, document)
    }
  })
}
