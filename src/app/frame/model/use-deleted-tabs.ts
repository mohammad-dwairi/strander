import { useEffect, useEffectEvent, useRef } from 'react'

import type { FrameModel } from './frame-model'

/**
 * Closes the tabs of what is gone, on both sides: another window can delete it, and so can an AI app. What is typed in one and
 * not saved is still named in the bar at the bottom, and asked about before the window closes.
 */
export const useDeletedTabs = ({ state: { places }, onScreen, ways }: FrameModel) => {
  /** What was there once. Something new can have its tab before the list that it goes into is read. */
  const seen = useRef(new Set<string>())
  const closeDeleted = useEffectEvent(() => {
    const gone = places.tabs.filter((id) => seen.current.has(id) && onScreen.isGone(id))
    places.tabs.filter((id) => onScreen.tabOf(id)).forEach((id) => seen.current.add(id))
    if (gone.length > 0) {
      ways.closeGone((id) => id !== undefined && gone.includes(id))
    }
  })
  useEffect(() => closeDeleted())
}
