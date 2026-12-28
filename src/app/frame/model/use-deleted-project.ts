import { useEffect, useEffectEvent, useRef } from 'react'

import type { FrameState } from '../state/use-frame-state'

/** Leaves the project on screen once it is gone: another window can delete it, and so can the time since the last launch. */
export const useDeletedProject = ({ places, records, writings, codeFiles, ticketWritings }: FrameState) => {
  const seenId = useRef<string>(undefined)
  const leaveDeleted = useEffectEvent((id: string) => {
    writings.drop(id)
    codeFiles.drop(id)
    ticketWritings.drop(id)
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
