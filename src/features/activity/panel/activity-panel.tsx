import { type FC, type ReactNode, useState } from 'react'
import { Button } from 'react-aria-components'

import { Banner, Dialog, IconButton } from '@components/controls'
import type { Activity } from '@ipc/types/activity'
import type { Project } from '@ipc/types/project'
import {
  deletedByUndo,
  didWords,
  hasTexts,
  PlaceIcon,
  shownOf,
  titleOf,
  useActivity,
  useActivityOfDay,
  useUndoChange
} from '@records/activity'
import { dayName, dayOf } from '@records/reminder'
import { errorWords, momentWords } from '@records/words'
import { useWorkspaceName } from '@records/workspace'
import { AboutDay } from './about-day'
import styles from './activity-panel.module.css'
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
  /** What stands above the list, such as the apps that are at work. */
  readonly children?: ReactNode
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
  children,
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
        {children}
        {only && onAllDays && <OneDay name={dayName(only, today)} onShowAll={onAllDays} />}
        {!only && data?.length === 0 && <p className={styles.nothing}>What you change will be listed here.</p>}
        {error && <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>}
        {days.map((day) => (
          <section key={day} className={styles.day}>
            {!only && <h3 className={styles.label}>{dayName(day, today)}</h3>}
            <ul aria-label={dayName(day, today)} className={styles.list}>
              {shown
                .filter((one) => doneOn(one) === day)
                .map((one) => {
                  const { id, app, at, place, undoneBy } = one
                  const did = didWords(one)
                  const title = titleOf(place, workspaceName)
                  const isUndone = undoneBy !== null
                  const isForGood = deletedByUndo(one) !== undefined
                  return (
                    <li key={id} className={styles.entry}>
                      <Button className={styles.row} onPress={() => onOpen(one)}>
                        <PlaceIcon place={place} />
                        <span className={styles.words}>
                          <span className={styles.name}>{title}</span>
                          <span className={styles.about}>
                            {[
                              ...(isUndone ? ['Undone'] : app ? [app] : []),
                              did,
                              ...whereWords(one),
                              momentWords(at, new Date(at))
                            ].join(' · ')}
                          </span>
                        </span>
                      </Button>
                      {app !== null && (
                        <span className={styles.actions}>
                          {hasTexts(one) && !isUndone && (
                            <Button
                              aria-label={`Show changes: ${did}, ${title}`}
                              className={styles.action}
                              onPress={() => onShowChange(one)}
                            >
                              Show changes
                            </Button>
                          )}
                          {!(isUndone && isForGood) && !one.isKept && one.did.do !== 'take-back' && (
                            <Button
                              aria-label={`${isUndone ? 'Redo' : 'Undo'}: ${did}, ${title}`}
                              className={styles.action}
                              isDisabled={undoing.isPending}
                              onPress={() => (isForGood ? setAsked(one) : undo(undoneBy ?? id))}
                            >
                              {isUndone ? 'Redo' : 'Undo'}
                            </Button>
                          )}
                        </span>
                      )}
                      {undoing.error && undoing.variables.id === (undoneBy ?? id) && (
                        <Banner>{errorWords(undoing.error)}</Banner>
                      )}
                    </li>
                  )
                })}
            </ul>
          </section>
        ))}
        {only && data && <AboutDay listed={data.length} />}
      </div>
      {asked && (
        <Dialog
          title={`Delete ${deletedByUndo(asked)}?`}
          action="Delete it"
          kind="danger"
          onSubmit={() => {
            undo(asked.id)
            setAsked(undefined)
          }}
          onClose={() => setAsked(undefined)}
        >
          <p>
            {asked.place.in === 'folder'
              ? `To undo what ${asked.app} did, the folder is deleted. What is in it stays, where the folder was.`
              : `To undo what ${asked.app} did, it is deleted with everything in it.`}{' '}
            This can’t be undone.
          </p>
        </Dialog>
      )}
    </section>
  )
}
