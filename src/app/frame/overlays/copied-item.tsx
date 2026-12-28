import type { FC } from 'react'

import { Copying, ItemLinks } from '@app/document'
import { useFrameModel } from '../model/frame-model'

/** The copy for others that is made of the open document. Its links lead nowhere, as they will for others. */
export const CopiedItem: FC = () => {
  const { state, onScreen } = useFrameModel()
  const { records, code, writings, asks } = state
  const { place } = onScreen.sides.used
  if (!place || asks.copiedId !== place.id) {
    return null
  }
  return (
    <ItemLinks
      place={place}
      codebases={records.project ? code.codebases.data : undefined}
      writings={writings}
      onOpenFile={() => {}}
      onOpenRecord={() => {}}
    >
      <Copying place={place} writings={writings} onClose={() => asks.setCopiedId(undefined)} />
    </ItemLinks>
  )
}
