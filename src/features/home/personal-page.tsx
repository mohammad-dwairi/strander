import type { FC } from 'react'

import { Button } from '@components/controls'
import { PinnedNotes } from '@features/pinned-notes'
import { useReminders } from '@records/reminder'
import { dayWords } from '@records/words'
import { takeOff } from '@records/workspace'
import { Begin } from './begin'
import { Board, type PartViews, useArranged } from './board'
import { Capture } from './capture'
import { Bare } from './cards'
import { Failures } from './failures'
import type { HomeProps } from './home'
import styles from './home.module.css'
import { Reminders, shownOn } from './reminders'
import { useViews } from './use-views'
import { Workspaces } from './workspaces'

/** The day, a line to write down what comes to mind, and below them what the person arranged. */
export const PersonalPage: FC<HomeProps> = (props) => {
  const { workspace, others, toOthers, now, projects, isArranging, onArrange, recentFirst } = props
  const { views: shared, today, recent, pins } = useViews(props)
  const arranged = useArranged(workspace.id, true)
  const reminders = useReminders(workspace.id)
  const shown = shownOn(today, reminders.data ?? [])
  const isNew = recent.hasNone && reminders.data?.length === 0 && projects?.length === 0
  const views: PartViews = {
    ...shared,
    begin: {
      draw: () => (
        <Begin
          onCreateProject={props.onCreateProject}
          onCreateWorkspace={toOthers.onCreate}
          onShowAgents={props.onShowAgents}
        />
      ),
      action: () => (
        <Button
          kind="quiet"
          aria-label="Dismiss Begin with"
          onPress={() => arranged.change(takeOff(arranged.layout, 'begin'))}
        >
          Dismiss
        </Button>
      )
    },
    workspaces: {
      draw: (size) => <Workspaces {...toOthers} size={size} workspaces={others} now={now} recentFirst={recentFirst} />
    },
    reminders:
      shown.length > 0
        ? {
            draw: (size) => (
              <Reminders
                size={size}
                workspaceId={workspace.id}
                reminders={shown}
                today={today}
                sought={props.sought}
                onFound={props.onFound}
              />
            )
          }
        : isNew
          ? {
              draw: () => (
                <Bare title="No reminders">
                  Write something down above and choose “Remind me”. It is here until it is done.
                </Bare>
              )
            }
          : {}
  }
  return (
    <div className={styles.wide}>
      <div className={styles.page}>
        <h1 className={styles.title}>{dayWords(now)}</h1>
        <Capture
          workspaceId={workspace.id}
          today={today}
          items={props.items}
          captured={props.captured}
          onCapture={props.onCapture}
        />
        <PinnedNotes workspaceId={workspace.id} projectId={null} now={now} />
        {isNew && (
          <p className={styles.hint}>Keep a thought, or give it a day and Strander reminds you. Only you see Home.</p>
        )}
        <Failures
          layout={arranged.layout}
          of={[
            { part: 'reminders', error: reminders.error, retry: () => void reminders.refetch() },
            { part: 'continue', error: recent.error, retry: recent.retry },
            { part: 'pins', error: pins.error, retry: () => void pins.refetch() }
          ]}
        />
        <Board arranged={arranged} views={views} isArranging={isArranging} onArrange={onArrange} />
      </div>
    </div>
  )
}
