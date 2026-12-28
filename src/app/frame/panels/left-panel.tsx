import type { FC } from 'react'

import { useFrameModel } from '../model/frame-model'
import { LeftCode } from './left-code'
import { LeftCommit } from './left-commit'
import { LeftContents } from './left-contents'

/** The panel at the left, where the contents, the trackers, the code, the commit and the pull requests take turns. */
export const LeftPanel: FC = () => {
  const { state, onScreen } = useFrameModel()
  const { left, showLeft } = state.panels
  const hide = () => showLeft()
  switch (left) {
    case 'trackers':
      return onScreen.trackers.panel(hide)
    case 'code':
      return <LeftCode />
    case 'commit':
      return <LeftCommit />
    case 'pull requests':
      return onScreen.pulls.panel(hide)
    case 'contents':
      return <LeftContents />
    default:
      return null
  }
}
