import { type FC, useEffect, useEffectEvent } from 'react'

import type { ItemSummary } from '@ipc/types/item-summary'
import type { NamedTicket } from '@ipc/types/named-ticket'
import type { Pin } from '@ipc/types/pin'
import type { Project } from '@ipc/types/project'
import type { RecentItem } from '@ipc/types/recent-item'
import type { Workspace } from '@ipc/types/workspace'
import type { Captured } from './capture'
import { PersonalPage } from './personal-page'
import type { Sought } from './reminders'
import { WorkspacePage } from './workspace-page'
import type { WorkspaceActions } from './workspaces'

export interface HomeProps {
  readonly workspace: Workspace
  /** The other ones, which Home leads to. */
  readonly others: readonly Workspace[]
  readonly toOthers: WorkspaceActions
  readonly now: Date
  /** The projects, the one that was open last first, or nothing until they are read. */
  readonly projects?: readonly Project[]
  /** What is in no project, or nothing until it is read. */
  readonly items?: readonly ItemSummary[]
  readonly captured: Captured
  readonly onCapture: (captured: Captured) => void
  /** The reminder that the person came for. */
  readonly sought?: Sought
  readonly onFound: () => void
  readonly onOpen: (item: RecentItem) => void
  readonly onOpenPin: (pin: Pin) => void
  readonly onOpenProject: (id: string) => void
  /** Opens a project in another window. */
  readonly onOpenProjectWindow: (id: string) => void
  readonly onCreateProject: () => void
  /** Creates a document that belongs to the workspace itself. */
  readonly onWrite: () => void
  readonly onAnnounce: () => void
  readonly onShowAllProjects: () => void
  /** Shows what AI apps do and ask. */
  readonly onShowAgents: () => void
  /** The day whose activity is on screen, when the person chose one. */
  readonly day?: string
  readonly onDay: (day?: string) => void
  readonly onOpenTicket: (ticket: NamedTicket) => void
  /** Puts the projects of a workspace that were open last first. */
  readonly recentFirst: (workspaceId: string, projects: readonly Project[]) => readonly Project[]
  /** Whether the person moves the parts of the page now. */
  readonly isArranging: boolean
  readonly onArrange: (isArranging: boolean) => void
}

/** The page of a workspace. That of Personal is Home, which a person starts the day with. */
export const Home: FC<HomeProps> = (props) => {
  const end = useEffectEvent(() => props.onArrange(false))
  // Whoever leaves the page is done with it.
  useEffect(() => () => end(), [])
  return props.workspace.isPersonal ? <PersonalPage {...props} /> : <WorkspacePage {...props} />
}
