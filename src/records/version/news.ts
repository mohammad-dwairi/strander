import type { Version } from '@ipc/types/version'

/** What apps wrote and the person did not look at yet. */
export interface News {
  /** The first and the last version that is new, which are the same for one alone. */
  readonly first: Version
  readonly last: Version
  /** The one before the first, which the person knows. */
  readonly known: Version
}

/** What is new in a document, of its versions with the last one first. */
export const newsIn = (versions: readonly Version[]): News | undefined => {
  const first = versions.findLastIndex(({ isNew }) => isNew)
  const known = versions[first + 1]
  return first >= 0 && known ? { first: versions[first], last: versions.find(({ isNew }) => isNew)!, known } : undefined
}
