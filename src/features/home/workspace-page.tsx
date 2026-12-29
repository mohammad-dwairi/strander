import type { FC } from 'react'

import { Banner } from '@components/controls'
import { Pins } from '@features/pins'
import { usePulse } from '@records/pulse'
import { dayOf } from '@records/reminder'
import { errorWords } from '@records/words'
import { useHiddenParts, usePlaceOf } from '@records/workspace'
import { Cover } from './cover'
import type { HomeProps } from './home'
import styles from './home.module.css'
import { LastItems } from './last-items'
import { NeedsYou } from './needs-you'
import { Numbers } from './numbers'
import { ProjectCards } from './project-list'
import { StartHere } from './start-here'
import { useLastItems } from './use-last-items'
import { useNeeds } from './use-needs'

/** What a workspace is about, how its work goes and what waits there. A part that has nothing to show is not there. */
export const WorkspacePage: FC<HomeProps> = ({ workspace, now, projects, ...props }) => {
  const workspaceId = workspace.id
  const hidden = useHiddenParts(workspaceId)
  const recent = useLastItems(workspaceId)
  const { data: pulse, error, refetch } = usePulse(workspaceId, now)
  const needs = useNeeds(workspaceId, pulse?.late ?? [], now)
  const placeOf = usePlaceOf(workspaceId, projects)
  const today = dayOf(now)
  const isNew = recent.hasNone && projects?.length === 0
  const cards = !isNew && !hidden.has('projects') ? projects : undefined
  return (
    <div className={styles.wide}>
      <Cover workspace={workspace} projects={cards ?? []} now={now} />
      <div className={`${styles.page} ${styles.below}`}>
        {cards && (
          <ProjectCards
            projects={cards}
            pulse={pulse}
            today={today}
            onOpen={props.onOpenProject}
            onOpenWindow={props.onOpenProjectWindow}
            onCreate={props.onCreateProject}
            onShowAll={props.onShowAllProjects}
          />
        )}
        <div className={styles.pins}>
          <Pins workspaceId={workspaceId} projectId={null} projects={projects} onOpen={props.onOpenPin} />
        </div>
        {isNew && <StartHere workspace={workspace} onCreateProject={props.onCreateProject} />}
        {error && <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>}
        {needs.isAny && !hidden.has('needs') && (
          <NeedsYou
            asking={needs.asking}
            late={needs.late}
            today={today}
            onAnswer={props.onShowActivity}
            onOpenTicket={props.onOpenTicket}
          />
        )}
        {pulse && (
          <Numbers
            pulse={pulse}
            projects={projects}
            today={today}
            hidden={hidden}
            day={props.day}
            onDay={props.onDay}
          />
        )}
        <LastItems recent={recent} isHidden={hidden.has('continue')} placeOf={placeOf} onOpen={props.onOpen} />
      </div>
    </div>
  )
}
