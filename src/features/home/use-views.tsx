import { usePins } from '@records/pin'
import { usePulse } from '@records/pulse'
import { dayOf } from '@records/reminder'
import { usePlaceOf } from '@records/workspace'
import type { PartViews } from './board'
import { Continue } from './continue'
import type { HomeProps } from './home'
import { Activity } from './numbers'
import { Pinned } from './pinned'
import { Projects, ProjectsAction } from './projects'
import { useLastItems } from './use-last-items'

/** What Home and the page of any other workspace both have, each part as far as there is something of it. */
export const useViews = ({ workspace, now, projects, ...props }: HomeProps) => {
  const { id: workspaceId, isPersonal: isHome } = workspace
  const today = dayOf(now)
  const recent = useLastItems(workspaceId)
  const pulse = usePulse(workspaceId, now)
  const pins = usePins({ workspaceId, projectId: null })
  const placeOf = usePlaceOf(workspaceId, projects)
  const { data } = pulse
  const pinned = pins.data ?? []
  const views: PartViews = {
    projects:
      projects && projects.length > 0
        ? {
            draw: (size) => (
              <Projects
                size={size}
                isHome={isHome}
                projects={projects}
                pulse={data}
                today={today}
                onOpen={props.onOpenProject}
                onOpenWindow={props.onOpenProjectWindow}
                onCreate={props.onCreateProject}
                onShowAll={props.onShowAllProjects}
              />
            ),
            action: (size) => (
              <ProjectsAction
                size={size}
                isHome={isHome}
                count={projects.length}
                onCreate={props.onCreateProject}
                onShowAll={props.onShowAllProjects}
              />
            )
          }
        : {},
    continue:
      recent.last.length > 0
        ? {
            draw: (size) => (
              <Continue
                size={size}
                workspaceId={workspaceId}
                items={recent.last}
                now={now}
                placeOf={placeOf}
                onOpen={props.onOpen}
              />
            )
          }
        : {},
    activity: data?.days.some(({ changes }) => changes.person + changes.apps > 0)
      ? {
          label: 'Activity by day',
          draw: (size) => (
            <Activity
              size={size}
              pulse={data}
              workspace={workspace}
              projects={projects ?? []}
              today={today}
              chosen={props.day}
              onChoose={props.onDay}
            />
          )
        }
      : { label: 'Activity by day' },
    pins:
      pinned.length > 0
        ? {
            draw: (size) => (
              <Pinned size={size} workspaceId={workspaceId} pins={pinned} placeOf={placeOf} onOpen={props.onOpenPin} />
            )
          }
        : {}
  }
  return { views, today, recent, pulse, pins }
}
