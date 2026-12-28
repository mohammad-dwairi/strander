import type { FC } from 'react'

import { ResizeHandle } from '@components/controls'
import { useFrameModel } from '../model/frame-model'

/** What the panel at the bottom is made higher with. */
export const BottomHandles: FC = () => {
  const { panels, code } = useFrameModel().state
  const { sizes, isTerminalShown, isGitShown } = panels
  return (
    <>
      {isTerminalShown && (
        <ResizeHandle label="Resize terminal" side="bottom" property="--height-terminal" {...sizes.terminal} />
      )}
      {isGitShown && code.place && (
        <ResizeHandle label="Resize Git" side="bottom" property="--height-git" {...sizes.git} />
      )}
    </>
  )
}
