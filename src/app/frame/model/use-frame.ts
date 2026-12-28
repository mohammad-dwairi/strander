import type { FrameProps } from '../frame-props'
import { type OnScreen, useOnScreen } from '../shown/use-on-screen'
import { useFrameState } from '../state/use-frame-state'
import { type Ways, waysOf } from '../ways/ways-of'
import type { FrameModel } from './frame-model'
import { isCovered } from './is-covered'
import { useDeletedProject } from './use-deleted-project'
import { useFrameKeys } from './use-frame-keys'
import { useShown } from './use-shown'
import { useStartOfTerminals } from './use-start-of-terminals'
import { useWindowLook } from './use-window-look'

/** Puts together what the window knows, what it shows by that, and what leads on from there. */
export const useFrame = (props: FrameProps): FrameModel => {
  const state = useFrameState(props)
  // What is on screen leads elsewhere only once the person presses it, and the ways are known by then.
  const onScreen: OnScreen = useOnScreen(state, {
    onOpen: (id) => ways.openHere(id),
    onOpenElsewhere: (id, projectId) => ways.openElsewhere(id, projectId),
    onClose: (ids) => ways.closeItems(ids)
  })
  const ways: Ways = waysOf(state, onScreen)
  const model = { state, onScreen, ways, isCovered: isCovered(state, onScreen) }
  useFrameKeys(model)
  useWindowLook(model)
  useDeletedProject(state)
  useShown(model)
  useStartOfTerminals(state)
  return model
}
