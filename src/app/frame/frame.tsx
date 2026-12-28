import type { FC } from 'react'

import { shellStyles } from '@app/shell'
import { LeftStripe } from './bars/left-stripe'
import { RightStripe } from './bars/right-stripe'
import { WindowStatus } from './bars/window-status'
import { WindowTitle } from './bars/window-title'
import { ChangedCodeDialogs } from './dialogs/changed-code-dialogs'
import { CodebaseDialogs } from './dialogs/codebase-dialogs'
import { FolderTask } from './dialogs/folder-task'
import { ItemDialogs } from './dialogs/item-dialogs'
import { KeysOfGit } from './dialogs/keys-of-git'
import { NewCodeDialog } from './dialogs/new-code-dialog'
import { ProjectDialogs } from './dialogs/project-dialogs'
import { WorkspaceDialogs } from './dialogs/workspace-dialogs'
import type { FrameProps } from './frame-props'
import { FrameContext } from './model/frame-model'
import { useFrame } from './model/use-frame'
import { CopiedItem } from './overlays/copied-item'
import { OtherProjectAsked } from './overlays/other-project-asked'
import { PresentedItem } from './overlays/presented-item'
import { WindowSearch } from './overlays/window-search'
import { Middle } from './panels/middle'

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
