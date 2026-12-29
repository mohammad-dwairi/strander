import { useEffect, useEffectEvent } from 'react'

import type { Shown } from '@ipc/types/shown'
import type { FrameModel } from './frame-model'

/** Goes to what the person pressed a notification about. */
export const useShown = ({ state, onScreen, ways }: FrameModel) => {
  const { workspace, shown, onShown, onWorkspace, places, panels, records } = state
  const show = useEffectEvent((shown: Shown) => {
    if (shown.is === 'agents') {
      panels.showActivity(onScreen.sides.isOwnHome, true)
      return onShown()
    }
    // The reminders are in Personal alone, whose frame takes the place of this one and shows them.
    if (!workspace.isPersonal) {
      return records.personalId && onWorkspace(records.personalId)
    }
    ways.leave()
    places.goHomeOf()
  })
  useEffect(() => {
    if (shown) {
      show(shown)
    }
  }, [shown])
}
