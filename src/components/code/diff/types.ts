import type { Point } from '../editor'
import type { TextActions } from '../menu'
import type { DiffLines, DiffSide } from './diff-lines'
import type { LineWriting } from './line-writing'

export interface CodeDiffProps {
  /** The name of the file, which tells the language. */
  readonly name: string
  readonly before: string
  readonly now: string
  /** What each side is, for whoever hears it. */
  readonly labels: { readonly before: string; readonly now: string }
  /** Whether something can stand under a line. */
  readonly hasNotes?: boolean
}

/** Who puts changes back in the text of now, and takes that back. The diff itself changes nothing. */
export interface DiffRollback {
  /** `next` is the text of now without a change, and `now` the one that the person saw. */
  readonly onRollback: (next: string, now: string) => void
  readonly onUndo: () => void
  readonly onRedo: () => void
}

/** What the menu of one side is about: what is selected there, or the line with the cursor. */
export interface DiffMenu {
  readonly at: Point
  readonly text: TextActions
  /** Puts the changes of these lines back. Nothing where there are none, or nobody can. */
  readonly rollBack?: () => void
  /** Writes beside these lines. Nothing where nobody can. */
  readonly write?: () => void
}

/** Two states of a text beside each other, with the same lines at the same height. Nothing can be written in either. */
export interface CodeDiff {
  readonly mount: (host: HTMLElement) => () => void
  /** Shows other states. The place on the page stays. */
  readonly show: (before: string, now: string) => void
  readonly toNext: () => void
  readonly toPrevious: () => void
  /** Puts an element under a line, until the function that it gives is called. */
  readonly addNote: (side: DiffSide, line: number, element: HTMLElement) => () => void
  /** Says which lines somebody writes about right now, which are marked. */
  readonly markWritten: (lines: readonly DiffLines[]) => void
  /** Says who writes beside the lines from now on. */
  readonly letWrite: (writing?: LineWriting) => void
  /** Offers to put each change back from now on, or not any more. */
  readonly letRollBack: (rollback?: DiffRollback) => void
  /** Says who shows the menu from now on. */
  readonly hearMenu: (onMenu?: (menu: DiffMenu) => void) => void
  /** Writes beside the lines that are selected on the side that had the focus last. */
  readonly write: () => void
  readonly dispose: () => void
}
