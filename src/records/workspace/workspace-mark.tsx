import type { FC } from 'react'

import { Icon, LargeIcon } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import { Mark, type MarkProps } from '@records/project'

export interface WorkspaceMarkProps {
  readonly workspace: Workspace
  readonly size: MarkProps['size']
}

/** What stands for a workspace: a house for Home, and the letters of any other. */
export const WorkspaceMark: FC<WorkspaceMarkProps> = ({ workspace: { name, initials, isPersonal }, size }) => {
  if (!isPersonal) {
    return <Mark name={name} initials={initials} size={size} />
  }
  return size === 16 ? <Icon name="home" /> : <LargeIcon name="home" />
}
