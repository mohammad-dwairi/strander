import { useEffect, useRef } from 'react'

import { SCRATCHES } from '@app/places'
import { ROW_HEIGHT } from '@components/lists'
import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import { pathTo } from '@records/folder'

export interface OpenItemOptions {
  readonly folders: readonly Folder[]
  /** The item on screen. */
  readonly item?: ItemSummary
  /** The ids of the rows that are not in a folded folder, from the top. */
  readonly rowsInSight: () => readonly string[]
  /** Opens folders beside the ones that are open. */
  readonly onReveal: (ids: readonly string[]) => void
}

/**
 * Keeps the item on screen in sight in the contents, once it is opened or moved. The person can fold its folder after
 * that. Gives what shows it again.
 */
export const useOpenItem = ({ folders, item, rowsInSight, onReveal }: OpenItemOptions) => {
  /** The element that scrolls. */
  const list = useRef<HTMLDivElement>(null)
  /** The row to bring into sight, once its folders are open. */
  const wanted = useRef<string>(undefined)
  const way =
    item?.kind === 'scratch'
      ? SCRATCHES
      : pathTo(folders, item?.folderId)
          .map(({ id }) => id)
          .join(' ')
  const itemId = item?.id
  useEffect(() => {
    if (!itemId) {
      return
    }
    wanted.current = itemId
    if (way) {
      onReveal(way.split(' '))
    }
  }, [itemId, way, onReveal])

  const scrollToWanted = () => {
    const box = list.current
    if (!box || !wanted.current) {
      return
    }
    const at = rowsInSight().indexOf(wanted.current)
    if (at < 0) {
      return
    }
    wanted.current = undefined
    const top = at * ROW_HEIGHT
    const isSeen = top >= box.scrollTop && top + ROW_HEIGHT <= box.scrollTop + box.clientHeight
    if (!isSeen) {
      box.scrollTop = top - (box.clientHeight - ROW_HEIGHT) / 2
    }
  }
  useEffect(scrollToWanted)
  return {
    list,
    isInFolder: way !== '',
    showAgain: () => {
      wanted.current = itemId
      if (way) {
        onReveal(way.split(' '))
      }
      scrollToWanted()
    }
  }
}
