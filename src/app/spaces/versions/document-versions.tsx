import type { FC } from 'react'

import { VersionList } from '@features/versions'
import type { OneDocument } from '@ipc/types/one-document'
import type { Writings } from '@records/item'
import { lookAt, type Looking, useVersions, useVersionTask } from '@records/version'

export interface DocumentVersionsProps {
  readonly document: OneDocument
  readonly writings: Writings
  readonly now: Date
  readonly looking?: Looking
  readonly onLook: (looking: Looking) => void
}

/** The versions of a document. */
export const DocumentVersions: FC<DocumentVersionsProps> = ({ document, writings, now, looking, onLook }) => {
  const { data: list, error, refetch } = useVersions(document)
  const { mutate, isPending, error: refusal } = useVersionTask(document, writings)
  return (
    <VersionList
      {...{ list, now }}
      error={error ?? refusal}
      onRetry={error ? () => void refetch() : undefined}
      openNumber={looking?.number}
      isBusy={isPending}
      onSave={(name, done) => mutate({ do: 'save', name }, { onSuccess: done })}
      onOpen={(number) => onLook(lookAt(number, looking?.areSides))}
    />
  )
}
