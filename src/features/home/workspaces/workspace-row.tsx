import type { FC } from 'react'
import type { PressEvent } from 'react-aria-components'

import type { Workspace } from '@ipc/types/workspace'
import { WorkspaceMark } from '@records/workspace'
import { Row } from '../cards'
import { useWaiting } from './use-waiting'
import own from './workspaces.module.css'

interface WorkspaceRowProps {
  readonly workspace: Workspace
  readonly now: Date
  readonly onPress: (event: PressEvent) => void
}

/** A workspace in a list, with how much waits for the person there. */
export const WorkspaceRow: FC<WorkspaceRowProps> = ({ workspace, now, onPress }) => {
  const waiting = useWaiting(workspace, now)
  return (
    <span className={own.row}>
      <Row
        icon={<WorkspaceMark workspace={workspace} size={28} />}
        name={workspace.name}
        place={waiting?.words}
        tone={waiting?.tone}
        isStacked
        isWay
        onPress={onPress}
      />
    </span>
  )
}
