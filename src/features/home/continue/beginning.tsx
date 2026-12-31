import { type FC, useMemo } from 'react'

import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useItem } from '@records/item'
import { KindPicture } from '../cards'
import { beginningOf } from './beginning-of'
import own from './item-card.module.css'

/** The first words of a document, or a picture of one when it has none. */
export const Beginning: FC<{ place: ItemOfPlace }> = ({ place }) => {
  const { data, error } = useItem(place)
  const content = data?.details.content
  const words = useMemo(() => (content?.kind === 'document' ? beginningOf(content.text) : ''), [content])
  if (!data && !error) {
    return null
  }
  return words ? <span className={own.words}>{words}</span> : <KindPicture kind="document" />
}
