import type { FC } from 'react'

import { useChangesOfVersion } from '@records/version'
import type { About } from './about'
import { ChangedPart } from './changed-part'

export interface ChangedForProps {
  readonly about: About
  readonly commentId: string
  /** The version that has the changes. */
  readonly version: number
}

/** What an app changed for one comment in a version. */
export const ChangedFor: FC<ChangedForProps> = ({ about, commentId, version }) => {
  const of = useChangesOfVersion(about.document, about.versions, about.comments, version)
  return of?.changes
    .filter((change) => change.commentId === commentId)
    .map((change) => (
      <ChangedPart
        key={`${change.hunk.is.from} ${change.hunk.was.from}`}
        {...{ of, change }}
        now={about.text}
        onWrite={about.onWrite}
      />
    ))
}
