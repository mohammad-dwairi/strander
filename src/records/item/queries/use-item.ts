import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { itemKey } from './cache'

/** One item, whole. */
export const useItem = (place: ItemOfPlace) =>
  useQuery({
    queryKey: itemKey(place),
    queryFn: () => call('read_item', place)
  })
