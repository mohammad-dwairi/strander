import type { Workspace } from '@ipc/types/workspace'
import { usePulse } from '@records/pulse'
import { count } from '@records/tracker'
import { useNeeds } from '../use-needs'

/** What waits for the person in a workspace, in words, or nothing until that is counted. */
export const useWaiting = ({ id }: Workspace, now: Date) => {
  const { data: pulse } = usePulse(id, now)
  const needs = useNeeds(id, pulse, now)
  if (!pulse) {
    return undefined
  }
  return needs.count > 0
    ? { words: `${count(needs.count, 'thing')} ${needs.count === 1 ? 'needs' : 'need'} you`, tone: 'waiting' as const }
    : { words: 'Nothing waits for you' }
}
