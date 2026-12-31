import type { FC } from 'react'

import { shellStyles } from '@app/shell'
import { LeftStripe, RightStripe, WindowStatus, WindowTitle } from './bars'
import {
  ChangedCodeDialogs,
  CodebaseDialogs,
  FolderTask,
  ItemDialogs,
  KeysOfGit,
  NewCodeDialog,
  ProjectDialogs,
  WorkspaceDialogs
} from './dialogs'
import type { FrameProps } from './frame-props'
import { FrameContext, useFrame } from './model'
import { AddedStep, CopiedItem, OtherProjectAsked, PresentedItem, WindowSearch } from './overlays'
import { Middle } from './panels'

/**
 * An open workspace: the bars, the contents of what is open in it, and the home of the workspace or of one of its
 * projects, a page with all of a kind, or an item with its details.
 */
export const Frame: FC<FrameProps> = (props) => {
  const model = useFrame(props)
  const { trackers, folders, agents } = model.onScreen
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
        <AddedStep />
        <WorkspaceDialogs />
        <ProjectDialogs />
        <WindowSearch />
        <CodebaseDialogs />
        <NewCodeDialog />
        <ChangedCodeDialogs />
        <OtherProjectAsked />
        <ItemDialogs />
        {trackers.dialogs}
        {folders.dialogs}
        <KeysOfGit />
        <FolderTask />
      </div>
    </FrameContext>
  )
}
