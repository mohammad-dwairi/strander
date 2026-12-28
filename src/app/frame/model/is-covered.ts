import type { OnScreen } from '../shown/use-on-screen'
import type { FrameState } from '../state/use-frame-state'

/** Whether a dialog, the search, a presentation or a copy for others stands before the window. */
export const isCovered = ({ asks, codeAsks, records, code }: FrameState, { sides, ...spaces }: OnScreen) => {
  const { place } = sides.used
  const isThere = (codebaseId?: string) => code.codebases.data?.some(({ id }) => id === codebaseId) ?? false
  return (
    asks.dialog !== undefined ||
    asks.searchFor !== undefined ||
    asks.task !== undefined ||
    isThere(codeAsks.unlinkedId) ||
    codeAsks.newCode !== undefined ||
    codeAsks.renamed !== undefined ||
    codeAsks.deleted !== undefined ||
    (asks.asked !== undefined && records.list.some(({ id }) => id === asks.asked?.projectId)) ||
    spaces.trackers.isCovered ||
    spaces.pulls.isCovered ||
    spaces.agents.isCovered ||
    (place !== undefined && (asks.presented?.id === place.id || asks.copiedId === place.id))
  )
}
