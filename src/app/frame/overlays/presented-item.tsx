import type { FC } from 'react'

import { ItemLinks, Presenting } from '@app/document'
import { PresentedTour } from '@features/tours'
import { useFrameModel } from '../model'

/** The open document or canvas over the whole screen, or the open tour over the whole window. */
export const PresentedItem: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { writings, asks, tourSteps } = state
  const { presented, endPresenting } = asks
  const { place, item } = onScreen.sides.used
  if (!place || presented?.id !== place.id) {
    return null
  }
  return (
    <ItemLinks
      place={place}
      writings={writings}
      onOpenFile={(file, line) => {
        endPresenting()
        ways.openLinkedFile(file, line)
      }}
      onOpenRecord={ways.openFound}
    >
      {item?.kind === 'tour' ? (
        <PresentedTour
          place={place}
          writings={writings}
          at={tourSteps.at(place.id)}
          onGo={(step) => tourSteps.goTo(place.id, step)}
          onOpenPull={(...pull) => {
            endPresenting()
            onScreen.pulls.openAt(...pull)
          }}
          onEnd={ways.endPresenting}
        />
      ) : (
        <Presenting place={place} pageId={presented.pageId} writings={writings} onEnd={endPresenting} />
      )}
    </ItemLinks>
  )
}
