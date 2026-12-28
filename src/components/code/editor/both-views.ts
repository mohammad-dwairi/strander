import { type Compartment, EditorState, type StateEffect } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

import type { Blamed, Blaming } from './blame'
import type { BesideLines, CodeEditorProps, Hearing } from './types'

/** What the two views of an editor share, and which of them is what. */
export interface BothViews {
  readonly props: CodeEditorProps
  /** Whether the text can be written, which changes. */
  readonly writing: Compartment
  readonly blame: Blaming
  /** Who hears of what is pressed beside the lines of each view. */
  readonly heard: Map<EditorView, Hearing>
  /** The view that is there as long as the editor. */
  first: EditorView
  /** The one on the other side of the page, while both show the file. */
  second?: EditorView
  /** The one that the person was in last. */
  used: EditorView
  /** While the text comes from the file, nobody typed. */
  isReplacing: boolean
  isDisposed: boolean
  /** Where the page was, which an element outside the window forgets. */
  kept?: StateEffect<unknown>
  /** Whether the person comes to go on in it, until it is on screen. */
  isAwaited: boolean
  /** The text that it is compared with. */
  before?: string
  blamed?: Blamed
}

export const besideOf = ({ heard }: Pick<BothViews, 'heard'>, view: EditorView): BesideLines | undefined =>
  heard.get(view)?.()

export const writable = (canWrite: boolean) => EditorState.readOnly.of(!canWrite)

export const eachView = ({ first, second }: BothViews, tell: (view: EditorView) => void) => {
  tell(first)
  if (second) {
    tell(second)
  }
}
