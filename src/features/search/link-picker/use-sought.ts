import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { FileRoot } from '@records/codebase'
import { isThere, useFoundFiles, useFoundRecords } from '@records/search'

/** What has the words that are typed: records of the workspace but the item itself, and files of the folders of the Mac. */
export const useSought = (
  { workspaceId, projectId, id: itemId }: ItemOfPlace,
  roots: readonly FileRoot[],
  sought: string
) => {
  // Nothing in Strander is called like an address with its scheme.
  const isAddress = /^(https?:\/\/|www\.)/i.test(sought)
  const looked = isAddress ? '' : sought
  const hasFiles = roots.length > 0
  const records = useFoundRecords({ workspaceId, projectId: null }, looked || undefined)
  const files = useFoundFiles({ workspaceId, projectId: projectId ?? '' }, roots, hasFiles ? looked : '')
  const { projects, items, tickets } = (looked && records.data) || {}
  return {
    isAddress,
    records: [projects, items, tickets].flatMap((group) => group?.records ?? []).filter(({ id }) => id !== itemId),
    files: (looked && files.data) || [],
    isLooking: looked !== '' && ![records, ...(hasFiles ? [files] : [])].every(isThere),
    error: records.error ?? files.error
  }
}
