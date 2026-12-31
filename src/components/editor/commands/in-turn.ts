import { type Command, type EditorState, Selection, type Transaction } from 'prosemirror-state'

/** Puts what several commands do into one change. */
const asOne = (state: EditorState) => {
  const { tr } = state
  let now = state
  return {
    /** The state after what was done so far. */
    now: () => now,
    add: (step: Transaction) => {
      step.steps.forEach((each) => tr.step(each))
      now = now.apply(step)
    },
    /** Says whether anything was done. */
    end: (dispatch?: (tr: Transaction) => void) => {
      if (!tr.docChanged) {
        return false
      }
      tr.setSelection(Selection.fromJSON(tr.doc, now.selection.toJSON()))
      dispatch?.(tr.scrollIntoView())
      return true
    }
  }
}

/** Runs commands one after another as one change. One that does not apply is passed over. */
export const inTurn =
  (...commands: readonly Command[]): Command =>
  (state, dispatch) => {
    const { now, add, end } = asOne(state)
    for (const command of commands) {
      command(now(), add)
    }
    return end(dispatch)
  }

/** Runs the command that `next` has for the state by then again and again as one change, until there is none or it changes nothing. */
export const whileThere =
  (next: (state: EditorState) => Command | undefined): Command =>
  (state, dispatch) => {
    const { now, add, end } = asOne(state)
    for (let command = next(state); command; command = next(now())) {
      const { doc } = now()
      if (!command(now(), add) || now().doc.eq(doc)) {
        break
      }
    }
    return end(dispatch)
  }
