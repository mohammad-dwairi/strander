import type { LateTicket } from '@ipc/types/late-ticket'
import type { Pulse } from '@ipc/types/pulse'
import { stateOf, useAgents } from '@records/agent'

export type Needs = ReturnType<typeof useNeeds>

const none: readonly LateTicket[] = []

/** What waits for the person in a workspace: the AI apps that ask something there, and the tickets whose day has come. */
export const useNeeds = (workspaceId: string, pulse: Pulse | undefined, now: Date) => {
  const { late = none, lateCount = 0 } = pulse ?? {}
  const agents = useAgents()?.agents ?? []
  const asking = agents.filter(
    (agent) => agent.about?.workspaceId === workspaceId && stateOf(agent, now) === 'asking' && agent.isHere
  )
  // Not all that are late are named.
  return { asking, late, lateCount, count: asking.length + lateCount }
}
