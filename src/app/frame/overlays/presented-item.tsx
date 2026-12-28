import type { FC } from 'react'

import { ItemLinks, Presenting } from '@app/document'
import { useFrameModel } from '../model/frame-model'

/** The open document or canvas over the whole screen. */
export const PresentedItem: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { records, code, writings, asks } = state
  const { presented, endPresenting } = asks
  const { place } = onScreen.sides.used
  if (!place || presented?.id !== place.id) {
    return null
  }
  return (
    <ItemLinks
      place={place}
      codebases={records.project ? code.codebases.data : undefined}
      writings={writings}
      onOpenFile={(file, line) => {
        endPresenting()
        ways.openLinkedFile(file, line)
      }}
      onOpenRecord={ways.openFound}
    >
      <Presenting place={place} pageId={presented.pageId} writings={writings} onEnd={endPresenting} />
    </ItemLinks>
  )
}
