import type { FC } from 'react'

import { AccessDialog } from '@features/agents'
import { NewReminder } from '@features/home'
import { KeymapDialog } from '@features/keymap'
import { NewWorkspace, WorkspaceSettings } from '@features/workspaces'
import { useFrameModel } from '../model'

/** The dialogs of what is not in a project: the workspaces, the reminders and the settings of this Mac. */
export const WorkspaceDialogs: FC = () => {
  const { state, ways } = useFrameModel()
  const { workspace, workspaces, records, now, asks } = state
  const { dialog, close, settingsOf } = asks
  switch (dialog) {
    case 'workspace-settings':
      return (
        <WorkspaceSettings workspace={workspaces.find(({ id }) => id === settingsOf) ?? workspace} onClose={close} />
      )
    case 'new-workspace':
      return <NewWorkspace onCreated={({ id }) => ways.enterHere(id)} onClose={close} />
    case 'new-reminder':
      return records.personalId && <NewReminder personalId={records.personalId} now={now} onClose={close} />
    case 'keymap':
      return <KeymapDialog onClose={close} />
    case 'ai-access':
      return <AccessDialog projectId={records.project?.id} now={now} onClose={close} />
    default:
      return null
  }
}
