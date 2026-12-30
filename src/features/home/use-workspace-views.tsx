import type { Pulse } from '@ipc/types/pulse'
import { dayOf } from '@records/reminder'
import { usePlaceOf } from '@records/workspace'
import type { PartViews } from './board'
import type { HomeProps } from './home'
import { NeedsYou } from './needs-you'
import { Finished, Sprints, SprintsAction } from './numbers'
import { useNeeds } from './use-needs'

/** What the page of a workspace has and Home does not: what waits there, and how its work goes. */
export const useWorkspaceViews = (
  { workspace: { id: workspaceId }, now, projects, onShowAgents, onOpenTicket }: HomeProps,
  data?: Pulse
): PartViews => {
  const today = dayOf(now)
  const placeOf = usePlaceOf(workspaceId, projects)
  const needs = useNeeds(workspaceId, data, now)
  const sprints = (data?.sprints ?? []).filter(
    ({ tickets, days }) => tickets > 0 && days.first < days.last && days.first <= today
  )
  return {
    needs:
      needs.count > 0
        ? {
            draw: (size) => (
              <NeedsYou
                size={size}
                needs={needs}
                today={today}
                placeOf={placeOf}
                onAnswer={onShowAgents}
                onOpenTicket={onOpenTicket}
              />
            )
          }
        : {},
    finished: data?.days.some(({ finished }) => finished.person + finished.apps > 0)
      ? { draw: (size) => <Finished size={size} pulse={data} today={today} onOpenTicket={onOpenTicket} /> }
      : {},
    sprints:
      sprints.length > 0
        ? {
            draw: (size) => (
              <Sprints
                size={size}
                sprints={sprints}
                projects={projects ?? []}
                today={today}
                onOpenTicket={onOpenTicket}
              />
            ),
            action: (size) => <SprintsAction size={size} />
          }
        : {}
  }
}
