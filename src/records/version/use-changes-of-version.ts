import { useMemo } from 'react'

import type { DocumentComment } from '@ipc/types/document-comment'
import type { OneDocument } from '@ipc/types/one-document'
import type { Version } from '@ipc/types/version'
import { type ChangeOfVersion, changesOfVersion } from './hunks'
import { useVersionText } from './queries'

/** The changes of one version, with the two texts that they are between. */
export interface ChangesOfVersion {
  readonly was: string
  readonly is: string
  readonly changes: readonly ChangeOfVersion[]
}

/** What changed in the version `number` since the one before, and what of it a comment asked for. Nothing until both are read. */
export const useChangesOfVersion = (
  document: OneDocument,
  versions: readonly Version[],
  comments: readonly DocumentComment[],
  number?: number
): ChangesOfVersion | undefined => {
  const find = (wanted: number) => versions.find((version) => version.number === wanted)
  const { data: was } = useVersionText(document, number ? find(number - 1) : undefined)
  const { data: is } = useVersionText(document, number ? find(number) : undefined)
  return useMemo(
    () =>
      number !== undefined && was !== undefined && is !== undefined
        ? { was, is, changes: changesOfVersion({ number, was, is }, comments) }
        : undefined,
    [number, was, is, comments]
  )
}
