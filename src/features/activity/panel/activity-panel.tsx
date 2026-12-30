import { type FC, useState } from 'react'

import { Banner, IconButton } from '@components/controls'
import type { Activity } from '@ipc/types/activity'
import type { Project } from '@ipc/types/project'
import { deletedByUndo, shownOf, titleOf, useActivity, useActivityOfDay, useUndoChange } from '@records/activity'
import { dayName, dayOf } from '@records/reminder'
import { errorTitle, errorWords } from '@records/words'
import { useWorkspaceName } from '@records/workspace'
import { AboutDay } from './about-day'
import styles from './activity-panel.module.css'
import { AskDelete } from './ask-delete'
import { Entry } from './entry'
import { NothingChanged } from './nothing-changed'
import { OneDay } from './one-day'

export interface ActivityPanelProps {
  readonly workspaceId: string
  /** The project whose activity it is, or nothing for the whole workspace. */
  readonly projectId?: string
  /** The day whose activity it is alone, or nothing for what was done last. */
  readonly day?: string
  /** The projects of the workspace, whose names are said where it is the activity of all of them. */
  readonly projects?: readonly Project[]
  readonly now: Date
  /** The change that the page beside shows. */
  readonly openId?: number
  readonly onOpen: (activity: Activity) => void
  readonly onShowChange: (activity: Activity) => void
  readonly onHide: () => void
  /** Leads from the day back to what was done last. */
  readonly onAllDays?: () => void
}

/** What was done last, by the person and by the apps that they let in, under the day it was done on. */
export const ActivityPanel: FC<ActivityPanelProps> = ({
  workspaceId,
  projectId,
  day: only,
  projects = [],
  now,
  openId,
  onOpen,
  onShowChange,
  onHide,
  onAllDays
}) => {
  const last = useActivity(workspaceId, projectId ?? null)
  const ofDay = useActivityOfDay(workspaceId, only)
  const { data, error, refetch } = only ? ofDay : last
  const workspaceName = useWorkspaceName(workspaceId)
  const undoing = useUndoChange()
  const [asked, setAsked] = useState<Activity>()
  const undo = (id: number) => undoing.mutate({ workspaceId, id })
  const today = dayOf(now)
  const shown = shownOf(data ?? [])
  const doneOn = ({ at }: Activity) => dayOf(new Date(at))
  const days = [...new Set(shown.map(doneOn))]
  /** Where it is, in the activity of the whole workspace. */
  const whereWords = (one: Activity) =>
    projectId || ['project', 'workspace'].includes(one.place.in)
      ? []
      : one.projectId === null
        ? [workspaceName ?? '']
        : projects.filter(({ id }) => id === one.projectId).map(({ details }) => details.name)
  return (
    <section aria-label="Activity" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Activity</h2>
        <IconButton icon="minus" label="Hide activity" onPress={onHide} />
      </header>
      <div className={styles.content}>
        {only && onAllDays && <OneDay name={dayName(only, today)} onShowAll={onAllDays} />}
        {!only && data?.length === 0 && <NothingChanged />}
        {error && (
          <div className={styles.failed}>
            <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
          </div>
        )}
        {days.map((day) => (
          <section key={day} className={styles.day}>
            {!only && <h3 className={styles.label}>{dayName(day, today)}</h3>}
            <ul aria-label={dayName(day, today)} className={styles.list}>
              {shown
                .filter((one) => doneOn(one) === day)
                .map((one) => {
                  const { id, undoneBy } = one
                  return (
                    <Entry
                      key={id}
                      activity={one}
                      title={titleOf(one.place, workspaceName)}
                      where={whereWords(one)}
                      isOpen={id === openId}
                      isPending={undoing.isPending}
                      onOpen={() => onOpen(one)}
                      onShowChange={() => onShowChange(one)}
                      onTurn={() => (deletedByUndo(one) ? setAsked(one) : undo(undoneBy ?? id))}
                    >
                      {undoing.error && undoing.variables.id === (undoneBy ?? id) && (
                        <div className={styles.failed}>
                          <Banner title={errorTitle(undoing.error)}>{errorWords(undoing.error)}</Banner>
                        </div>
                      )}
                    </Entry>
                  )
                })}
            </ul>
          </section>
        ))}
        {only && data && <AboutDay listed={data.length} />}
      </div>
      {asked && (
        <AskDelete
          activity={asked}
          onDelete={() => {
            undo(asked.id)
            setAsked(undefined)
          }}
          onClose={() => setAsked(undefined)}
        />
      )}
    </section>
  )
}
