import type { OnScreen } from '../shown'
import type { FrameState } from '../state'

const isAsked = ({ asks, records }: FrameState) =>
  asks.dialog !== undefined ||
  asks.enteredId !== undefined ||
  asks.searchFor !== undefined ||
  asks.task !== undefined ||
  (asks.asked !== undefined && records.list.some(({ id }) => id === asks.asked?.projectId))

const isAskedOfCode = ({ codeAsks, code }: FrameState) => {
  const { unlinkedId, newCode, renamed, deleted } = codeAsks
  const isUnlinking = code.codebases.data?.some(({ id }) => id === unlinkedId) ?? false
  return isUnlinking || newCode !== undefined || renamed !== undefined || deleted !== undefined
}

/** Whether the item on screen is presented, or shown as a copy for others. */
const isShownWhole = ({ asks }: FrameState, { sides }: OnScreen) => {
  const { place } = sides.used
  return place !== undefined && (asks.presented?.id === place.id || asks.copiedId === place.id)
}

/** Whether a dialog, the search, a presentation or a copy for others stands before the window. */
export const isCovered = (state: FrameState, onScreen: OnScreen) =>
  isAsked(state) ||
  isAskedOfCode(state) ||
  [onScreen.trackers, onScreen.folders, onScreen.agents].some((space) => space.isCovered) ||
  isShownWhole(state, onScreen)
