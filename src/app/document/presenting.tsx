import { type FC, useEffect, useSyncExternalStore } from 'react'

import { useLook } from '@components/appearance'
import { Presentation } from '@components/presentation'
import type { Content } from '@ipc/types/content'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { type Draft, useItem, type Writings } from '@records/item'
import { useWholeScreen } from '@records/window'

export interface PresentingProps {
  readonly place: ItemOfPlace
  /** The page of the canvas that is presented, or nothing for a document. */
  readonly pageId?: string
  readonly writings: Writings
  readonly onEnd: () => void
}

/** What of an item is presented: a document, or the page with that id of a canvas. */
const shownOf = (content?: Content | Draft['content'], pageId?: string) => {
  if (content?.kind === 'document') {
    const { text, screens, look } = content
    return { text, screens, look }
  }
  const page = content?.kind === 'canvas' ? content.nodes.find(({ id }) => id === pageId) : undefined
  return page?.type === 'page' ? { text: page.text, screens: 'headings' as const, look: undefined } : undefined
}

/** The open document, or a page of the open canvas, over the whole screen, as it is typed by now. One that cannot be read says so on its page. */
export const Presenting: FC<PresentingProps> = ({ place, pageId, writings, onEnd }) => {
  const { data, error } = useItem(place)
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(place.id)
  const { title, content } = writing?.draft ?? data?.details ?? {}
  const shown = shownOf(content, pageId)
  // A page can be gone from its canvas.
  const hasFailed = content ? content.kind === 'canvas' && !shown : error !== null
  useEffect(() => {
    if (hasFailed) {
      onEnd()
    }
  }, [hasFailed, onEnd])
  useWholeScreen(shown !== undefined)
  const { hasTexture } = useLook(shown?.look)
  if (!shown) {
    return null
  }
  return (
    <Presentation
      title={title!.trim() || writing?.saved.title || 'No name'}
      text={shown.text}
      screens={shown.screens}
      hasTexture={hasTexture}
      onEnd={onEnd}
    />
  )
}
