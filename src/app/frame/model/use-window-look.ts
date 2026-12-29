import { useEffect, useLayoutEffect } from 'react'

import { showProjectColour } from '@components/appearance'
import type { FrameModel } from './frame-model'

/** Gives the window the colour of the open project, and a name by what is on screen. */
export const useWindowLook = ({ state, onScreen }: FrameModel) => {
  const { workspace } = state
  const { project } = state.records
  const { openId, tabOf } = onScreen
  const colour = project?.colour
  useLayoutEffect(() => {
    showProjectColour(colour)
    return () => showProjectColour()
  }, [colour])

  // The system names the window by it, such as in the menu "Window".
  const whereName = project?.details.name ?? workspace.name
  const tabTitle = openId && tabOf(openId)?.title
  const title = tabTitle ? `${whereName} – ${tabTitle}` : whereName
  useEffect(() => {
    document.title = title
    return () => {
      document.title = 'Strander'
    }
  }, [title])
}
