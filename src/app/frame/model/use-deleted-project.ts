import { useEffect, useEffectEvent, useRef } from 'react'

import { dropTyped } from '@app/typed'
import type { FrameState } from '../state'

/** Leaves the project on screen once it is gone: another window can delete it, and so can the time since the last launch. */
export const useDeletedProject = (state: FrameState) => {
  const { places, records } = state
  const seenId = useRef<string>(undefined)
  const leaveDeleted = useEffectEvent((id: string) => {
    dropTyped(state, id)
    places.closeProject(id)
  })
  const isRead = records.projects.data !== undefined
  const wantedId = places.projectId
  const isThere = records.project !== undefined
  const wasOpen = places.wasOpen(wantedId)
  useEffect(() => {
    if (isThere) {
      seenId.current = wantedId
    } else if (isRead && wantedId && (seenId.current === wantedId || wasOpen)) {
      leaveDeleted(wantedId)
    }
  }, [isRead, isThere, wantedId, wasOpen])
}
