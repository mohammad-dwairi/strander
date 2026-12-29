import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { KindIcon, useItems } from '@records/item'
import { TrackerIcon, useTrackers } from '@records/tracker'
import { rowOf } from './row'

/** How many items are offered before anything is typed. */
const RECENT = 6

/** What is beside the item and is most likely meant: its trackers, and the items that were changed last. */
export const useNear = ({ workspaceId, projectId, id }: ItemOfPlace) => {
  const trackers = useTrackers(workspaceId, projectId ?? undefined)
  const items = useItems(workspaceId, projectId)
  return [
    ...(trackers.data ?? []).map(({ tracker: { id, details } }) => rowOf('tracker', id, details.name, <TrackerIcon />)),
    ...(items.data ?? [])
      .filter((item) => item.id !== id)
      .sort((one, other) => other.updatedAt.localeCompare(one.updatedAt))
      .slice(0, RECENT)
      .map(({ id, title, kind }) => rowOf('item', id, title, <KindIcon kind={kind} />))
  ]
}
