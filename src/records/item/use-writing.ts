import { useEffect, useRef, useSyncExternalStore } from 'react'

import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useItem } from './queries'
import type { Writings } from './writing'

/**
 * Opens an item to write in. Who left it says so to `writings`: the frame for the page of an item, and with `endsHere`
 * this view, as it goes.
 */
export const useWriting = (
  place: ItemOfPlace,
  writings: Writings,
  { endsHere = false }: { readonly endsHere?: boolean } = {}
) => {
  const { data: item, error, refetch } = useItem(place)
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(place.id)
  const isOpen = useRef(false)
  useEffect(() => {
    // Once it ended, the person has left it, and only its view is still here.
    if (!item || (isOpen.current && !writings.all().has(item.id))) {
      return
    }
    isOpen.current = true
    writings.open(place.workspaceId, item)
  }, [item, place.workspaceId, writings])
  const { id } = place
  useEffect(() => {
    const leave = writings.show(id)
    return () => {
      leave()
      if (!endsHere) {
        return
      }
      isOpen.current = false
      writings.end(id)
    }
  }, [endsHere, id, writings])
  return {
    writing,
    /** Why it could not be read, or saved. */
    failure: writing ? writing.error : error,
    onRetry: () => void (writing ? writings.retry(place.id) : refetch())
  }
}
