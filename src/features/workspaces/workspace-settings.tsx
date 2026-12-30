import { type FC, useState } from 'react'

import { Dialog } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import { errorWords } from '@records/words'
import { useChangeWorkspace } from '@records/workspace'
import { calledOf, type Named, Naming } from './naming'
import { WindowPicture } from './window-picture'

export interface WorkspaceSettingsProps {
  /** The workspace as it is now: a save is on its revision. */
  readonly workspace: Workspace
  readonly onClose: () => void
}

/** Changes the name of a workspace and the letters of its badge. */
export const WorkspaceSettings: FC<WorkspaceSettingsProps> = ({ workspace, onClose }) => {
  const [named, setNamed] = useState<Named>(workspace)
  const { mutate, isPending, error } = useChangeWorkspace()
  const { id, revision } = workspace
  const called = calledOf(named)
  return (
    <Dialog
      title="Workspace settings"
      top={<WindowPicture {...called} />}
      action="Save"
      isPending={isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() => mutate({ id, revision, ...called }, { onSuccess: onClose })}
      onClose={onClose}
    >
      <Naming value={named} onChange={setNamed} />
    </Dialog>
  )
}
