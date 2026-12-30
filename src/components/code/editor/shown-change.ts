import type { EditorView } from '@codemirror/view'

import type { Change } from '../changes'
import { changeOf, compared, pressing, rollBack } from './change-marks'
import type { ShownChange } from './types'

/** What there is to say of a change, and what puts it back. */
export const shownChange = (view: EditorView, change: Change): ShownChange => {
  const { before } = view.state.field(compared)!
  return {
    kind: changeOf(change),
    before: before.sliceString(change.fromA, Math.max(change.fromA, change.toA - 1)),
    rollBack: view.state.readOnly ? undefined : () => void rollBack(view, [change]),
    onShown: (isShown) => view.dispatch({ effects: pressing.of(isShown ? change : undefined) })
  }
}
