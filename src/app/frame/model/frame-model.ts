import { createContext, use } from 'react'

import type { OnScreen } from '../shown/use-on-screen'
import type { FrameState } from '../state/use-frame-state'
import type { Ways } from '../ways/ways-of'

/** All that a part of the window can show and do. */
export interface FrameModel {
  readonly state: FrameState
  readonly onScreen: OnScreen
  readonly ways: Ways
  /** Whether something stands before the whole window, which the keys belong to then. */
  readonly isCovered: boolean
}

export const FrameContext = createContext<FrameModel | undefined>(undefined)

/** What the window around a part of it has. */
export const useFrameModel = () => {
  const model = use(FrameContext)
  if (!model) {
    throw new Error('A part of the window stands outside of it')
  }
  return model
}
