import { useMemo } from 'react'

import type { DocumentComment } from '@ipc/types/document-comment'
import type { OneDocument } from '@ipc/types/one-document'
import type { Version } from '@ipc/types/version'
import { newsIn } from './news'
import { type ChangesOfVersion, useChangesOfVersion } from './use-changes-of-version'

/**
 * What an app changed in the last version that the person did not look at, although they had commented and no comment asked
 * for it. Nothing when there is no such change.
 */
export const useChangedApart = (
  document: OneDocument,
  versions: readonly Version[],
  comments: readonly DocumentComment[]
): ChangesOfVersion | undefined => {
  const last = newsIn(versions)?.last.number
  const isCommented = last !== undefined && comments.some(({ version }) => (version ?? 0) < last)
  const of = useChangesOfVersion(document, versions, comments, isCommented ? last : undefined)
  return useMemo(() => {
    const changes = of?.changes.filter(({ commentId }) => !commentId) ?? []
    return of && changes.length > 0 ? { ...of, changes } : undefined
  }, [of])
}
