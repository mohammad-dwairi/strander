import { type RefObject, useEffect } from 'react'

import { ROW_HEIGHT } from '@components/lists'
import type { Wanted } from './use-wanted'

/** Puts a row in the middle of the list, unless it is in sight. */
const scrollTo = (box: HTMLElement, top: number) => {
  const isSeen = top >= box.scrollTop && top + ROW_HEIGHT <= box.scrollTop + box.clientHeight
  if (!isSeen) {
    box.scrollTop = top - (box.clientHeight - ROW_HEIGHT) / 2
  }
}

/** Scrolls to the wanted file once its row is there, and only when it is not in sight. */
export const useScrollToWanted = (
  list: RefObject<HTMLElement | null>,
  inSight: readonly string[] | undefined,
  { path, forget }: Wanted
) =>
  useEffect(() => {
    const box = list.current
    const wanted = path()
    const at = wanted === undefined ? -1 : (inSight?.indexOf(wanted) ?? -1)
    if (!box || at < 0) {
      return
    }
    forget()
    scrollTo(box, at * ROW_HEIGHT)
  })
