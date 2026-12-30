import type { Text } from '@codemirror/state'

import type { TextActions } from '../menu'
import type { CodePlace } from '../place'
import type { Blamed } from './blame'
import type { LineChange } from './change-marks'

export interface CodeEditorProps {
  /** The name of the file, which tells the language. */
  readonly name: string
  readonly text: string
  readonly canWrite: boolean
  /** Called when the person changed the text. */
  readonly onChange: () => void
  /** Called when other lines are selected, with the first and the last of them, or nothing for a cursor alone. */
  readonly onSelect?: (lines?: ChosenLines) => void
}

/** The first and the last line that are selected, from 1. */
export type ChosenLines = readonly [first: number, last: number]

/** A place in the window. */
export interface Point {
  readonly x: number
  readonly y: number
}

/** Lines that are not as in the text that the editor is compared with. */
export interface ShownChange {
  readonly kind: LineChange
  /** What stood there before. */
  readonly before: string
  /** Puts it back, as one step that can be undone. Nothing in a file that cannot be written. */
  readonly rollBack?: () => void
  /** Says whether something about it is on screen, so that its mark stands out. */
  readonly onShown: (isShown: boolean) => void
}

/** What the menu of an editor is about. */
export interface CodeMenu {
  readonly at: Point
  /** The change that the line has, or those of what is selected. */
  readonly change?: ShownChange
  /** What can be done with the text, or nothing for the menu beside the lines. */
  readonly text?: TextActions
}

/** What happens when the person presses what stands beside the lines, or asks for a menu. */
export interface BesideLines {
  /** The mark of a change was pressed, and this is the place below it. */
  readonly onChange: (change: ShownChange, at: Point) => void
  /** The right button was pressed there or in the text, or the keys for a menu. */
  readonly onMenu: (menu: CodeMenu) => void
  /** What is marked is another one by now, so what is shown of a change is over. */
  readonly onMoved: () => void
  /** The commit of a line was pressed. */
  readonly onCommit: (commit: string) => void
  /** The person asked by keys who wrote the lines, or not to see it any more. */
  readonly onBlame: () => void
}

/** Who hears of it now, or nobody. */
export type Hearing = () => BesideLines | undefined

/** A state of the text, which costs nothing to keep and little to compare. */
export type CodeText = Text

/**
 * An editor of a file with code. It lives longer than the view that shows it, so that the cursor, the place on the page and
 * what can be undone stay while another file is on screen.
 *
 * It takes the plain text of the clipboard alone, and draws the signs that nobody sees, such as those that turn the
 * direction of a text, so that code does what it seems to do.
 *
 * It can be drawn in two elements at once, for the two sides of the page. The second view has a cursor and a place of its
 * own, and the same text: what is typed in one is in the other at once, and both undo the same steps.
 */
export interface CodeEditor {
  /**
   * Draws the editor in an element of the page, until the function that it returns is called. `hearing` says who hears of
   * what is pressed beside the lines there.
   */
  readonly mount: (host: HTMLElement, hearing?: Hearing) => () => void
  /** The text as it is now. */
  readonly text: () => CodeText
  /** Puts another text in its place, as one step that can be undone. What is the same stays, and the cursor with it. */
  readonly replace: (text: string) => void
  /** The same for what the person asked for elsewhere, such as beside the text before. */
  readonly rewrite: (text: string) => void
  readonly undo: () => void
  readonly redo: () => void
  readonly allowWriting: (canWrite: boolean) => void
  /** Marks the lines that are not as in another text, such as that of the last commit, or none without one. */
  readonly compare: (before?: string) => void
  /** Shows who wrote the lines of that other text, or does not any more without them. */
  readonly blame: (blamed?: Blamed) => void
  /**
   * Selects a place, brings it to the middle of the page and puts the cursor there, at once or when it is drawn next.
   * Without a place, the person goes on where they were.
   */
  readonly goTo: (place?: CodePlace) => void
  /** The number of the line with the cursor, from 1. */
  readonly line: () => number
  readonly focus: () => void
  readonly dispose: () => void
}
