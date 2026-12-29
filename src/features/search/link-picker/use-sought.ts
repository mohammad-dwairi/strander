import type { Codebase } from '@ipc/types/codebase'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useFoundFiles, useFoundRecords } from '@records/search'

/** What has the words that are typed: records of the workspace but the item itself, and files of the codebases. */
export const useSought = (
  { workspaceId, projectId, id: itemId }: ItemOfPlace,
  codebases: readonly Codebase[],
  sought: string
) => {
  // Nothing in Strander is called like an address with its scheme.
  const isAddress = /^(https?:\/\/|www\.)/i.test(sought)
  const looked = isAddress ? '' : sought
  const hasCode = codebases.length > 0
  const records = useFoundRecords({ workspaceId, projectId: null }, looked || undefined)
  const files = useFoundFiles({ workspaceId, projectId: projectId ?? '' }, codebases, hasCode ? looked : '')
  const { projects, items, tickets } = (looked && records.data) || {}
  return {
    isAddress,
    records: [projects, items, tickets].flatMap((group) => group?.records ?? []).filter(({ id }) => id !== itemId),
    files: (looked && files.data) || [],
    isLooking:
      looked !== '' &&
      [records, ...(hasCode ? [files] : [])].some(
        ({ data, error, isPlaceholderData }) => !error && (data === undefined || isPlaceholderData)
      ),
    error: records.error ?? files.error
  }
}
