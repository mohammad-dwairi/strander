import type { FC } from 'react'

import { Icon, LargeIcon } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import { Mark } from '@records/project'

export interface WorkspaceMarkProps {
  readonly workspace: Workspace
  readonly size: 'small' | 'medium'
}

/** What stands for a workspace: a person for Personal, and the initials of any other. */
export const WorkspaceMark: FC<WorkspaceMarkProps> = ({ workspace: { name, isPersonal }, size }) => {
  if (!isPersonal) {
    return <Mark name={name} size={size} />
  }
  return size === 'small' ? <Icon name="person" /> : <LargeIcon name="person" />
}
