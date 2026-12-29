import type { FC } from 'react'

import { Banner } from '@components/controls'
import { Pins } from '@features/pins'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Pin } from '@ipc/types/pin'
import type { Project } from '@ipc/types/project'
import type { RecentItem } from '@ipc/types/recent-item'
import type { Workspace } from '@ipc/types/workspace'
import { dayOf, useRecentItems, useReminders } from '@records/reminder'
import { errorWords } from '@records/words'
import { usePlaceOf } from '@records/workspace'
import { Capture, type Captured } from './capture'
import { Continue } from './continue'
import styles from './home.module.css'
import { ProjectList } from './project-list'
import { Reminders, shownOn, type Sought } from './reminders'
import { StartHere } from './start-here'
import { TopOfHome } from './top-of-home'
import { type WorkspaceActions, Workspaces } from './workspaces'

/** How many items the person can go on with from here. */
const MOST = 3

/** Whether a list is read and has nothing in it. */
const isEmpty = (list?: readonly unknown[]) => list?.length === 0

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
}

/**
 * The home page of a workspace: what is announced and pinned there, what the person worked on last, and the projects.
 * Personal is the one that a person starts the day with: it has the day in place of its name, a line to write down what
 * comes to mind, the ways into the other workspaces, and what they have to think of today. What has nothing to show is not there.
 */
export const Home: FC<HomeProps> = ({
  workspace,
  others,
  toOthers,
  now,
  projects,
  items,
  captured,
  onCapture,
  sought,
  onFound,
  onOpen,
  onOpenPin,
  onOpenProject,
  onOpenProjectWindow,
  onCreateProject
}) => {
  const { id: workspaceId, isPersonal } = workspace
  const reminders = useReminders(isPersonal ? workspaceId : undefined)
  const recent = useRecentItems(workspaceId)
  const placeOf = usePlaceOf(workspaceId, projects)
  const today = dayOf(now)
  const shown = shownOn(today, reminders.data ?? [])
  // The sidebar has the scratches, which are seldom gone on with.
  const last = (recent.data ?? []).filter(({ item }) => item.kind !== 'scratch').slice(0, MOST)
  const isNew = isEmpty(recent.data) && (!isPersonal || isEmpty(reminders.data)) && isEmpty(projects)
  return (
    <div className={styles.page}>
      <TopOfHome workspace={workspace} now={now} />
      <div className={styles.pins}>
        <Pins workspaceId={workspaceId} projectId={null} projects={projects} onOpen={onOpenPin} />
      </div>
      {isPersonal && (
        <>
          <Capture workspaceId={workspaceId} today={today} items={items} captured={captured} onCapture={onCapture} />
          <Workspaces {...toOthers} workspaces={others} />
        </>
      )}
      {isNew && <StartHere workspace={workspace} onCreateProject={onCreateProject} />}
      {reminders.error && <Banner onRetry={() => void reminders.refetch()}>{errorWords(reminders.error)}</Banner>}
      {shown.length > 0 && (
        <Reminders workspaceId={workspaceId} reminders={shown} today={today} sought={sought} onFound={onFound} />
      )}
      {recent.error && <Banner onRetry={() => void recent.refetch()}>{errorWords(recent.error)}</Banner>}
      {last.length > 0 && <Continue items={last} placeOf={placeOf} onOpen={onOpen} />}
      {projects && !isNew && (
        <ProjectList
          projects={projects}
          onOpen={onOpenProject}
          onOpenWindow={onOpenProjectWindow}
          onCreate={onCreateProject}
        />
      )}
    </div>
  )
}
