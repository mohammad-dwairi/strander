import { useMemo } from 'react'

import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useItem } from '@records/item'
import { beginningOf } from './beginning'

/** The first words of an item, nothing of them when it has none, and undefined until it is read. */
export const useBeginning = (place: ItemOfPlace) => {
  const { data, error } = useItem(place)
  const content = data?.details.content
  return useMemo(() => (content ? beginningOf(content) : error ? '' : undefined), [content, error])
}
