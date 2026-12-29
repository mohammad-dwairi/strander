import type { FC } from 'react'

import { Banner } from '@components/controls'
import { Pins } from '@features/pins'
import { usePulse } from '@records/pulse'
import { dayOf, useReminders } from '@records/reminder'
import { dayWords, errorWords } from '@records/words'
import { useHiddenParts, usePlaceOf } from '@records/workspace'
import { Capture } from './capture'
import type { HomeProps } from './home'
import styles from './home.module.css'
import { LastItems } from './last-items'
import { ActivityTiles } from './numbers'
import { ProjectList } from './project-list'
import { Reminders, shownOn } from './reminders'
import { StartHere } from './start-here'
import { useLastItems } from './use-last-items'
import { Workspaces } from './workspaces'

/** The day, a line to write down what comes to mind, the ways into the other workspaces, and what to think of today. */
export const PersonalPage: FC<HomeProps> = ({ workspace, others, toOthers, now, projects, items, ...props }) => {
  const workspaceId = workspace.id
  const hidden = useHiddenParts(workspaceId)
  const reminders = useReminders(workspaceId)
  const recent = useLastItems(workspaceId)
  const { data: pulse } = usePulse(workspaceId, now)
  const placeOf = usePlaceOf(workspaceId, projects)
  const today = dayOf(now)
  const shown = shownOn(today, reminders.data ?? [])
  const isNew = recent.hasNone && reminders.data?.length === 0 && projects?.length === 0
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{dayWords(now)}</h1>
      <div className={styles.pins}>
        <Pins workspaceId={workspaceId} projectId={null} projects={projects} onOpen={props.onOpenPin} />
      </div>
      <Capture
        workspaceId={workspaceId}
        today={today}
        items={items}
        captured={props.captured}
        onCapture={props.onCapture}
      />
      <Workspaces {...toOthers} workspaces={others} />
      {isNew && <StartHere workspace={workspace} onCreateProject={props.onCreateProject} />}
      {reminders.error && <Banner onRetry={() => void reminders.refetch()}>{errorWords(reminders.error)}</Banner>}
      {shown.length > 0 && (
        <Reminders
          workspaceId={workspaceId}
          reminders={shown}
          today={today}
          sought={props.sought}
          onFound={props.onFound}
        />
      )}
      <LastItems recent={recent} isHidden={hidden.has('continue')} placeOf={placeOf} onOpen={props.onOpen} />
      {pulse && !hidden.has('activity') && (
        <div className={styles.section}>
          <ActivityTiles days={pulse.days} today={today} chosen={props.day} onChoose={props.onDay} />
        </div>
      )}
      {projects && !isNew && !hidden.has('projects') && (
        <ProjectList
          projects={projects}
          onOpen={props.onOpenProject}
          onOpenWindow={props.onOpenProjectWindow}
          onCreate={props.onCreateProject}
        />
      )}
    </div>
  )
}
