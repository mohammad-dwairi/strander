import type { FC } from 'react'

import { VersionsPanel } from '@features/versions'
import type { OneDocument } from '@ipc/types/one-document'
import type { Writings } from '@records/item'
import { lookAt, type Looking, useVersions, useVersionTask } from '@records/version'

export interface DocumentVersionsProps {
  readonly document: OneDocument
  readonly writings: Writings
  readonly now: Date
  readonly looking?: Looking
  readonly onLook: (looking: Looking) => void
  readonly onHide: () => void
}

/** The panel with the versions of a document. */
export const DocumentVersions: FC<DocumentVersionsProps> = ({ document, writings, now, looking, onLook, onHide }) => {
  const { data: list, error, refetch } = useVersions(document)
  const { mutate, isPending, error: refusal } = useVersionTask(document, writings)
  return (
    <VersionsPanel
      {...{ list, now, onHide }}
      error={error ?? refusal}
      onRetry={error ? () => void refetch() : undefined}
      openNumber={looking?.number}
      isBusy={isPending}
      onSave={(name, done) => mutate({ do: 'save', name }, { onSuccess: done })}
      onOpen={(number) => onLook(lookAt(number, looking?.areSides))}
    />
  )
}
