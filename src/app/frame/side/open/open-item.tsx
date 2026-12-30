import type { FC } from 'react'

import { ItemLinks } from '@app/document'
import { CanvasPage } from '@features/canvas'
import { ItemPage } from '@features/items'
import { PageTab } from '@features/pages'
import { useFrameModel } from '../../model'
import type { PageSideProps } from '../page-side'
import { usePageSide } from '../use-page-side'

/** The item that a side of the page shows, in the view of its kind. */
export const OpenItem: FC<PageSideProps> = ({ side }) => {
  const { state, ways } = useFrameModel()
  const { records, code, writings, pageFiles } = state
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
  return (
    <ItemLinks
      key={place.id}
      place={place}
      codebases={records.project ? code.codebases.data : undefined}
      writings={writings}
      onOpenFile={ways.openLinkedFile}
      onOpenRecord={ways.openFound}
    >
      <ItemPage place={place} writings={writings} />
    </ItemLinks>
  )
}
