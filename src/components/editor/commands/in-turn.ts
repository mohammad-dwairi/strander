import { type Command, Selection } from 'prosemirror-state'

/** Runs commands one after another as one change. One that does not apply is passed over. */
export const inTurn =
  (...commands: readonly Command[]): Command =>
  (state, dispatch) => {
    const { tr } = state
    let now = state
    for (const command of commands) {
      command(now, (step) => {
        step.steps.forEach((each) => tr.step(each))
        now = now.apply(step)
      })
    }
    tr.setSelection(Selection.fromJSON(tr.doc, now.selection.toJSON()))
    if (!tr.docChanged) {
      return false
    }
    dispatch?.(tr.scrollIntoView())
    return true
  }
