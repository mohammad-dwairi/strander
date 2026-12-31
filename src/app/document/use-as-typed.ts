import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useItem, type Writings } from '@records/item'
import { useOpenWriting } from '@records/saving'

/** An item as it is typed by now, or as it was saved last. It is always called something, also while its title is empty. */
export const useAsTyped = (place: ItemOfPlace, writings: Writings) => {
  const { data, error } = useItem(place)
  const writing = useOpenWriting(writings, place.id)
  const { title, content } = writing?.draft ?? data?.details ?? {}
  return { title: title?.trim() || writing?.saved.title || 'No name', content, error }
}
