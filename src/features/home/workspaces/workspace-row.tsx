import type { FC } from 'react'

import type { Workspace } from '@ipc/types/workspace'
import { Mark } from '@records/project'
import { Row } from '../cards'
import { useWaiting } from './use-waiting'
import own from './workspaces.module.css'

interface WorkspaceRowProps {
  readonly workspace: Workspace
  readonly now: Date
  readonly onEnter: () => void
}

/** A workspace in a list, with how much waits for the person there. */
export const WorkspaceRow: FC<WorkspaceRowProps> = ({ workspace, now, onEnter }) => {
  const waiting = useWaiting(workspace, now)
  return (
    <span className={own.row}>
      <Row
        icon={<Mark name={workspace.name} size={28} />}
        name={workspace.name}
        place={waiting?.words}
        tone={waiting?.tone}
        isStacked
        onPress={onEnter}
      />
    </span>
  )
}
