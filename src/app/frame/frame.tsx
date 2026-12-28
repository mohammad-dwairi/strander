import type { FC } from 'react'

import { shellStyles } from '@app/shell'
import { LeftStripe } from './bars'
import { RightStripe } from './bars'
import { WindowStatus } from './bars'
import { WindowTitle } from './bars'
import { ChangedCodeDialogs } from './dialogs'
import { CodebaseDialogs } from './dialogs'
import { FolderTask } from './dialogs'
import { ItemDialogs } from './dialogs'
import { KeysOfGit } from './dialogs'
import { NewCodeDialog } from './dialogs'
import { ProjectDialogs } from './dialogs'
import { WorkspaceDialogs } from './dialogs'
import type { FrameProps } from './frame-props'
import { FrameContext } from './model'
import { useFrame } from './model'
import { CopiedItem } from './overlays'
import { OtherProjectAsked } from './overlays'
import { PresentedItem } from './overlays'
import { WindowSearch } from './overlays'
import { Middle } from './panels'

/**
 * An open workspace: the bars, the contents of what is open in it, and the home of the workspace or of one of its
 * projects, a page with all of a kind, or an item with its details.
 */
export const Frame: FC<FrameProps> = (props) => {
  const model = useFrame(props)
  const { trackers, pulls, agents } = model.onScreen
  return agents.around(
    <FrameContext value={model}>
      <div className={shellStyles.window}>
        <WindowTitle />
        <div className={shellStyles.middle}>
          <LeftStripe />
          <Middle />
          <RightStripe />
        </div>
        <WindowStatus />
        <PresentedItem />
        <CopiedItem />
        <WorkspaceDialogs />
        <ProjectDialogs />
        <WindowSearch />
        <CodebaseDialogs />
        <NewCodeDialog />
        <ChangedCodeDialogs />
        <OtherProjectAsked />
        <ItemDialogs />
        {trackers.dialogs}
        {pulls.dialogs}
        <KeysOfGit />
        <FolderTask />
      </div>
    </FrameContext>
  )
}
