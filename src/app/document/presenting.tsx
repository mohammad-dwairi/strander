import { type FC, useEffect, useSyncExternalStore } from 'react'

import { useLook } from '@components/appearance'
import { Presentation } from '@components/presentation'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useItem, type Writings } from '@records/item'
import { useWholeScreen } from '@records/window'

export interface PresentingProps {
  readonly place: ItemOfPlace
  /** The page of the canvas that is presented, or nothing for a document. */
  readonly pageId?: string
  readonly writings: Writings
  readonly onEnd: () => void
}

/** The open document, or a page of the open canvas, over the whole screen, as it is typed by now. One that cannot be read says so on its page. */
export const Presenting: FC<PresentingProps> = ({ place, pageId, writings, onEnd }) => {
  const { data, error } = useItem(place)
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(place.id)
  const { title, content } = writing?.draft ?? data?.details ?? {}
  const shown =
    content?.kind === 'canvas' ? content.nodes.find((node) => node.id === pageId && node.type === 'page') : content
  const hasFailed = content ? !shown : error !== null
  useEffect(() => {
    if (hasFailed) {
      onEnd()
    }
  }, [hasFailed, onEnd])
  const isPage = shown !== undefined && 'type' in shown && shown.type === 'page'
  const isDocument = shown !== undefined && 'kind' in shown && shown.kind === 'document'
  useWholeScreen(isPage || isDocument)
  const { hasTexture } = useLook(isDocument ? shown.look : undefined)
  if (!isPage && !isDocument) {
    return null
  }
  return (
    <Presentation
      title={title!.trim() || writing?.saved.title || 'No name'}
      text={shown.text}
      screens={isDocument ? shown.screens : 'headings'}
      hasTexture={hasTexture}
      onEnd={onEnd}
    />
  )
}
