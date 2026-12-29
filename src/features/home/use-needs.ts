import type { LateTicket } from '@ipc/types/late-ticket'
import { stateOf, useAgents } from '@records/agent'

/** What waits for the person in a workspace: the AI apps that ask something there, and the tickets whose day has come. */
export const useNeeds = (workspaceId: string, late: readonly LateTicket[], now: Date) => {
  const agents = useAgents()?.agents ?? []
  const asking = agents.filter(
    (agent) => agent.about?.workspaceId === workspaceId && stateOf(agent, now) === 'asking' && agent.isHere
  )
  return { asking, late, isAny: asking.length + late.length > 0 }
}
