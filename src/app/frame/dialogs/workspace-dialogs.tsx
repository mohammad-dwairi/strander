import type { FC } from 'react'

import { AccessDialog } from '@features/agents'
import { NewReminder } from '@features/home'
import { KeymapDialog } from '@features/keymap'
import { NewWorkspace, OpenWorkspace, RenameWorkspace } from '@features/workspaces'
import { useFrameModel } from '../model'

/** The dialogs of what is not in a project: the workspaces, the reminders and the settings of this Mac. */
export const WorkspaceDialogs: FC = () => {
  const { state, ways } = useFrameModel()
  const { workspace, workspaces, records, now, asks } = state
  const { dialog, close, enteredId, setEnteredId, renamedId } = asks
  const entered = workspaces.find(({ id }) => id === enteredId)
  if (entered) {
    return (
      <OpenWorkspace
        workspace={entered}
        onHere={() => ways.enterHere(entered.id)}
        onNewWindow={() => ways.enterNewWindow(entered.id)}
        onClose={() => setEnteredId(undefined)}
      />
    )
  }
  switch (dialog) {
    case 'rename-workspace':
      return <RenameWorkspace workspace={workspaces.find(({ id }) => id === renamedId) ?? workspace} onClose={close} />
    case 'new-workspace':
      return <NewWorkspace onCreated={({ id }) => ways.enterHere(id)} onClose={close} />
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
