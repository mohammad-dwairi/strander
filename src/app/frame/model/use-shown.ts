import { useEffect, useEffectEvent } from 'react'

import type { Shown } from '@ipc/types/shown'
import type { FrameModel } from './frame-model'

/** Goes to what the person pressed a notification about, or to what they went to from another window. */
export const useShown = ({ state, onScreen, ways }: FrameModel) => {
  const { workspace, isAlone, shown, onShown, onWorkspace, panels, records, terminals } = state
  const show = useEffectEvent((shown: Shown) => {
    if (shown.is === 'terminal') {
      terminals.goTo(shown.id)
      return onShown()
    }
    if (shown.is === 'agents') {
      panels.showActivity(onScreen.sides.isOwnHome, true)
      return onShown()
    }
    // A notification leads here only when no window leads to Home, so one is opened.
    if (isAlone) {
      ways.goToHome()
      return onShown()
    }
    // The rest is in Home alone, whose frame takes the place of this one and shows it.
    if (!workspace.isPersonal) {
      return records.personalId && onWorkspace(records.personalId)
    }
    if (shown.is === 'reminders') {
      return ways.goToHome()
    }
    ways.goToHome(shown.id ?? undefined)
    onShown()
  })
  useEffect(() => {
    if (shown) {
      show(shown)
    }
  }, [shown])
}
