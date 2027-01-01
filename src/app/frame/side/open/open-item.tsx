import type { FC } from 'react'

import { ItemLinks } from '@app/document'
import { CanvasPage } from '@features/canvas'
import { ItemPage } from '@features/items'
import { PageTab } from '@features/pages'
import { TourPage } from '@features/tours'
import { useFrameModel } from '../../model'
import { tourPropsOf } from '../../state'
import type { PageSideProps } from '../page-side'
import { usePageSide } from '../use-page-side'

/** The item that a side of the page shows, in the view of its kind. */
export const OpenItem: FC<PageSideProps> = ({ side }) => {
  const { state, onScreen, ways } = useFrameModel()
  const { records, writings, pageFiles, asks } = state
  const { item, place } = usePageSide(side).shown
  if (!place || !item) {
    return null
  }
  if (item.kind === 'canvas') {
    return (
      <CanvasPage
        key={place.id}
        place={place}
        items={records.itemList}
        writings={writings}
        onOpen={ways.openHere}
        onPresent={(pageId) => ways.present(place.id, pageId)}
      />
    )
  }
  if (item.kind === 'page') {
    return (
      <PageTab
        key={place.id}
        place={place}
        isFileShown={pageFiles.isShown(side, item.id)}
        onShowPage={() => pageFiles.switchFile(side, item.id)}
        isTurned={pageFiles.isTurned(item.id)}
        writings={writings}
      />
    )
  }
  // It covers the window then, and is drawn once.
  if (item.kind === 'tour' && asks.presented?.id === place.id) {
    return null
  }
  return (
    <ItemLinks
      key={place.id}
      place={place}
      writings={writings}
      onOpenFile={ways.openLinkedFile}
      onOpenRecord={ways.openFound}
    >
      {item.kind === 'tour' ? (
        <TourPage place={place} {...tourPropsOf(state, place.id)} onOpenPull={onScreen.pulls.openAt} />
      ) : item.kind === 'scratch' ? (
        <ItemPage place={place} writings={writings} />
      ) : (
        <>
          {onScreen.versions.textOf(place)}
          {onScreen.versions.pageOf(place, item.title)}
        </>
      )}
    </ItemLinks>
  )
}
