import { useKeys } from '@components/keymap'
import type { FrameModel } from './frame-model'
import { keysOf } from './keys-of'

/** Lets the keys act on the window, unless something stands before it. */
export const useFrameKeys = (model: FrameModel) => {
  const keys = keysOf(model)
  useKeys(model.isCovered ? Object.fromEntries(Object.keys(keys).map((id) => [id, undefined])) : keys)
  // Nothing has to be saved by hand, but whoever writes code presses it all the same, also in a dialog.
  useKeys({ save: model.state.tasks.saveAll }, { isInDialog: true })
}
