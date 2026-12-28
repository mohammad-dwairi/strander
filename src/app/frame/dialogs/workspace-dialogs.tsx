import type { FC } from 'react'

import { AccessDialog } from '@features/agents'
import { NewReminder } from '@features/home'
import { KeymapDialog } from '@features/keymap'
import { NewWorkspace, RenameWorkspace } from '@features/workspaces'
import { useFrameModel } from '../model/frame-model'

/** The dialogs of what is not in a project: the workspaces, the reminders and the settings of this Mac. */
export const WorkspaceDialogs: FC = () => {
  const { state, ways } = useFrameModel()
  const { workspace, records, now, asks, onWorkspace } = state
  const { dialog, close } = asks
  switch (dialog) {
    case 'rename-workspace':
      return <RenameWorkspace workspace={workspace} onClose={close} />
    case 'new-workspace':
      return (
        <NewWorkspace
          onCreated={({ id }) => {
            ways.leave()
            onWorkspace(id)
          }}
          onClose={close}
        />
      )
    case 'new-reminder':
      return (
        records.personalId && (
          <NewReminder personalId={records.personalId} now={now} isThere={workspace.isPersonal} onClose={close} />
        )
      )
    case 'keymap':
      return <KeymapDialog onClose={close} />
    case 'ai-access':
      return <AccessDialog now={now} onClose={close} />
    default:
      return null
  }
}
